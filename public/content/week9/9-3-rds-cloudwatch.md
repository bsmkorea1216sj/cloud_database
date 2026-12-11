---
title: 'RDS 모니터링과 CloudWatch'
week: 9
session: 3
awsServices:
  - Amazon RDS for PostgreSQL
  - Amazon CloudWatch
learningObjectives:
  - 모니터링이 필요한 이유와 베이스라인의 의미를 설명할 수 있습니다.
  - 서버의 4대 자원(CPU·메모리·디스크·네트워크)과 대표 RDS 지표를 연결할 수 있습니다.
  - SQL로 부하를 만들고 RDS 모니터링 탭과 CloudWatch에서 지표 변화를 관찰할 수 있습니다.
  - CloudWatch 경보를 만들어 기준을 넘는 상황을 감지할 수 있습니다.
---

> [!TIP]
> 장애가 난 뒤에 대응하면 비용이 큽니다. 운영자는 평소의 지표 모양(**베이스라인**)을 알고 있다가, 그것을 벗어나는 순간을 먼저 알아채야 합니다. 이 차시에서는 RDS가 CloudWatch로 보내는 지표를 서버의 4대 자원별로 정리하고, pgAdmin에서 일부러 부하를 만들어 그래프가 어떻게 움직이는지 본 뒤 CPU 경보를 걸어 봅니다.

> [!DOWNLOAD]
> 사전 준비: RDS 인스턴스 `cd-pg-1234`와 `dvdrental`. 이 차시는 실습용 스키마 `mon_lab`을 만들고 마지막에 지웁니다. 코랩 버전은 교안 Drive의 `CD9-3_RDS_PostgreSQL_CloudWatch_모니터링실습.ipynb`입니다.

> [!CONCEPT] 서버의 4대 자원과 RDS 지표
>
> | 자원 | 역할 | 대표 지표 | 학습용 기준(예시) |
> |---|---|---|---|
> | CPU | 쿼리 실행, 정렬, 조인, 연산 | `CPUUtilization`, `DBLoadCPU` | 80% 이상이 지속되면 쿼리 튜닝·사양 검토 |
> | 메모리 | 버퍼 캐시, 정렬·해시 작업 공간 | `FreeableMemory`, `SwapUsage` | 가용 메모리 100MB 아래, 스왑 증가 시 주의 |
> | 디스크 | 데이터 파일, WAL, 임시 파일 | `ReadIOPS`/`WriteIOPS`, `Read/WriteLatency`, `DiskQueueDepth`, `FreeStorageSpace`, `TransactionLogsDiskUsage` | 지연 10ms, 큐 10 이상, 여유 공간 10~15% 미만 주의 |
> | 네트워크 | 클라이언트 통신, 복제, 백업 | `NetworkReceiveThroughput`, `NetworkTransmitThroughput`, `DatabaseConnections` | 연결 수가 `max_connections`의 80% 이상이면 주의 |
>
> 위 수치는 출발점일 뿐입니다. 인스턴스 사양·디스크 종류·서비스마다 정상 범위가 다르므로 **각자의 베이스라인**을 먼저 기록하고 그 대비 변화를 봅니다. `DBLoad`는 동시에 활동 중인 세션 수로, vCPU 수를 넘으면 과부하 신호입니다(Performance Insights·Database Insights가 켜져 있어야 수집됩니다).

> [!ARCHITECTURE] 실습 아키텍처 다이어그램 - 지표 흐름
>
> ```
> [pgAdmin: 부하 SQL] --5432--> [RDS cd-pg-1234] --1분 단위 지표--> [Amazon CloudWatch]
>                                                                     ├─ RDS 콘솔 '모니터링' 탭
>                                                                     ├─ CloudWatch 대시보드
>                                                                     └─ 경보 cd-pg-cpu-high
> ```

## 실습 시작 전 · 계정과 콘솔 준비

교안 `09-3_RDS_모니터링_CloudWatch_16`를 보면서 진행합니다.

1. [AWS Management Console](https://console.aws.amazon.com/)에 로그인하고 리전이 **아시아 태평양(서울) ap-northeast-2**인지 확인합니다.
2. **RDS → 데이터베이스**에서 2-2에서 만든 `cd-pg-1234`의 상태를 확인합니다. **중지됨**이면 [[작업]] → **시작**을 클릭하고 **사용 가능**이 될 때까지 3~5분 기다립니다.
3. pgAdmin 4를 실행하고 `postgresqlLab` → **Databases → dvdrental**을 선택한 뒤 **Tools → Query Tool**을 엽니다.
4. Query Tool 탭 제목이 `dvdrental/postgres@postgresqlLab`인지 확인합니다. 접속이 안 되면 IP가 바뀐 경우가 많으므로 2-2 태스크 2의 28번 단계로 보안 그룹에 **내 IP**를 다시 추가합니다.

> [!NOTE] SQL 실행 방법
>
> Query Tool에서 여러 SQL을 적어 두고 실행할 문장만 드래그해 선택한 뒤 [[F5]]를 누르면 선택한 부분만 실행됩니다. 결과는 아래 **Data Output** 탭에 나옵니다.

## 태스크 1: 베이스라인 기록

1. **RDS → 데이터베이스 → `cd-pg-1234`**의 **모니터링** 탭을 엽니다. 오른쪽 위에서 기간을 **1시간**으로 바꿉니다.
2. 아래 지표의 현재 값을 표로 기록합니다. 이것이 "아무 일도 하지 않을 때"의 베이스라인입니다.

| 지표 | 현재 값 |
|---|---|
| CPUUtilization | (직접 기록) |
| FreeableMemory | (직접 기록) |
| DatabaseConnections | (직접 기록) |
| WriteIOPS | (직접 기록) |
| FreeStorageSpace | (직접 기록) |

3. Query Tool에서 연결 한도와 현재 연결 수를 확인합니다.

```sql
SHOW max_connections;
SELECT count(*) AS connections FROM pg_stat_activity;
```

> [!NOTE] 확인 기준
>
> `db.t3.micro`의 `max_connections`는 메모리에 비례해 정해지며 보통 100 안팎입니다(정확한 값은 결과로 확인). 80%가 몇 개인지 계산해 둡니다.

✅ **태스크 완료**: 부하 전 지표를 기록했습니다.

## 태스크 2: 부하를 만들고 지표 관찰하기

> [!WARNING] 부하는 짧고 제한적으로
>
> 아래 SQL은 각각 수십 초 안에 끝나도록 만들었습니다. 같은 인스턴스를 여러 사람이 쓰는 환경이 아니라면 문제가 없지만, 숫자를 크게 늘려 수 분 이상 돌리지 않습니다. 멈추지 않으면 툴바의 **Cancel query**(■)를 클릭합니다.

### 2.1 CPU

4. 계산만 하는 쿼리를 3~4번 연달아 실행합니다(한 번에 10~30초).

```sql
SET statement_timeout = '60s';
SELECT count(*), sum(length(md5(g::text)))
FROM generate_series(1, 5000000) g;
```

### 2.2 메모리와 임시 디스크

5. 정렬에 쓸 메모리(`work_mem`)를 일부러 작게 해 정렬이 디스크로 넘치게(spill) 만들고 실행 계획을 봅니다.

```sql
CREATE SCHEMA mon_lab;
CREATE TABLE mon_lab.big AS
SELECT g AS id, md5(g::text) AS txt, repeat('x', 200) AS pad
FROM generate_series(1, 300000) g;

SET work_mem = '1MB';
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM mon_lab.big ORDER BY txt;

SET work_mem = '64MB';
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM mon_lab.big ORDER BY txt;
RESET work_mem;
```

> [!NOTE] 확인 기준
>
> `work_mem = 1MB`에서는 `Sort Method: external merge  Disk: ...kB`와 `temp read/written`이 보이고, 64MB에서는 `Sort Method: quicksort  Memory: ...kB`로 바뀝니다. 메모리가 부족하면 디스크를 쓰게 되어 느려진다는 교안 설명을 실행 계획으로 확인한 것입니다. 두 `Execution Time`을 기록합니다.

### 2.3 쓰기 I/O

6. 같은 테이블을 여러 번 갱신해 쓰기와 WAL을 발생시킵니다.

```sql
UPDATE mon_lab.big SET pad = repeat('y', 200);
UPDATE mon_lab.big SET pad = repeat('z', 200);
```

### 2.4 연결 수

7. **Tools → Query Tool**을 3~4개 더 열고 각 탭에서 `SELECT 1;`을 실행해 연결을 늘린 뒤, 3번의 `count(*)`를 다시 실행합니다.

### 2.5 그래프 확인

8. 5분쯤 기다린 뒤 **모니터링** 탭을 새로 고칩니다. 지표는 1분 단위로 모이고 반영까지 몇 분 걸립니다.

> [!NOTE] 확인 기준
>
> - 2.1 시각에 `CPUUtilization`이 솟아오릅니다(1분 평균이라 100%까지 오르지 않을 수 있음).
> - 2.3 시각에 `WriteIOPS`, `WriteThroughput`, `TransactionLogsDiskUsage`가 늘어납니다.
> - 2.4 이후 `DatabaseConnections`가 탭 수만큼 늘었다가, 탭을 닫으면 줄어듭니다.
> - 그래프 변화가 작아도 정상입니다. 데이터가 작고 캐시에 있으면 디스크 읽기가 거의 일어나지 않습니다. 이때는 2.2의 실행 계획을 근거로 판단합니다.

✅ **태스크 완료**: 자원별로 부하를 만들고 지표가 반응하는 것을 확인했습니다.

## 태스크 3: CloudWatch 대시보드와 경보

### 3.1 대시보드

9. [CloudWatch 콘솔](https://console.aws.amazon.com/cloudwatch/)에서 **대시보드 → 대시보드 생성**을 클릭하고 이름 `cd-pg-dashboard`를 입력합니다.
10. 위젯 유형 **선**을 고르고 **지표 → RDS → 데이터베이스별 지표(DBInstanceIdentifier)**에서 `cd-pg-1234`의 `CPUUtilization`, `DatabaseConnections`, `WriteIOPS`를 선택해 [[위젯 생성]], [[대시보드 저장]]을 클릭합니다.

### 3.2 CPU 경보

11. CloudWatch 왼쪽 메뉴 **경보 → 모든 경보 → 경보 생성 → 지표 선택**에서 **RDS → 데이터베이스별 지표 → `cd-pg-1234` / CPUUtilization**을 선택합니다.
12. 아래처럼 설정합니다.

| 항목 | 값 |
|---|---|
| 통계 / 기간 | 평균 / 1분 |
| 조건 | 정적, **보다 큼**, 임계값 `80` |
| 추가 구성 | 경보를 알릴 데이터 포인트 `2` / `3` |
| 알림 | [[제거]]를 클릭해 알림 없이 생성(학습용) |
| 경보 이름 | `cd-pg-cpu-high` |

13. [[경보 생성]]을 클릭하고, 목록에서 상태가 **데이터 부족 → 정상(OK)**으로 바뀌는지 확인합니다.
14. (선택) 2.1의 쿼리를 숫자를 `20000000`으로 늘려 2~3분간 반복 실행하고 경보가 **경보 상태(ALARM)**로 바뀌는지 봅니다. `db.t3.micro`는 vCPU가 2개라 한 세션으로는 80%에 못 미칠 수 있으므로, Query Tool 두 탭에서 동시에 실행합니다.

> [!NOTE] 확인 기준
>
> 경보 상세의 그래프에 빨간 임계선(80)이 있고, 부하 구간의 CPU 선이 그 선에 얼마나 가까워졌는지 확인합니다. 실제 운영에서는 **알림**에 SNS 주제(이메일, Slack 등)를 연결해 담당자에게 알립니다.

> [!CONCEPT] 지표가 나빠지면 먼저 무엇을 볼까?
>
> 교안의 대처 순서는 ① 베이스라인 대비 이상치인지 ② 예정된 테스트·배치가 있었는지 ③ 보안 문제(비정상 연결·트래픽)는 아닌지 확인하는 것입니다. **사양 올리기(scale up)는 만병통치약이 아닙니다.** 같은 일을 하는 쿼리라도 실행 계획에 따라 자원 사용이 크게 다르므로, 10주차에서 배울 인덱스와 실행 계획을 함께 봅니다.

✅ **태스크 완료**: 대시보드와 CPU 경보를 만들고 경보 상태 변화를 관찰했습니다.

> [!TROUBLESHOOTING]
>
> | 증상 | 원인 | 확인·해결 |
> |---|---|---|
> | 그래프에 방금 부하가 안 보임 | 지표 수집·반영 지연 | 5분 뒤 새로 고침, 기간을 **1시간**으로 |
> | `DBLoad`가 비어 있음 | Performance Insights/Database Insights 미사용 또는 유휴 | 다른 지표로 실습, 필요 시 인스턴스 **수정**에서 활성화 |
> | 경보가 계속 **데이터 부족** | 인스턴스가 중지됨 | 인스턴스를 시작하면 지표가 다시 들어옴 |
> | `canceling statement due to statement timeout` | 4번의 `statement_timeout` | 정상 동작(과부하 방지). 숫자를 줄여 다시 실행 |

### 제출

| 항목 | 내용 |
|---|---|
| 베이스라인 | 태스크 1의 지표 표 |
| 메모리 | 2.2의 두 실행 계획에서 `Sort Method`와 `Execution Time` |
| 그래프 | 부하 구간이 보이는 CPUUtilization·WriteIOPS·DatabaseConnections 그래프 |
| 경보 | `cd-pg-cpu-high` 경보 설정 화면과 상태 |

## 리소스 정리

> [!WARNING]
> CloudWatch 경보와 대시보드는 무료 한도(경보 10개, 대시보드 3개)를 넘으면 매달 비용이 듭니다. 실습용으로 만든 것은 지웁니다.

### 태스크 1: 실습 객체와 CloudWatch 리소스 삭제

1. Query Tool에서 실습 스키마를 지웁니다.

```sql
DROP SCHEMA IF EXISTS mon_lab CASCADE;
```

2. 추가로 연 Query Tool 탭을 모두 닫습니다.
3. **CloudWatch → 경보**에서 `cd-pg-cpu-high`를 선택하고 [[작업]] → **삭제**를 클릭합니다.
4. **CloudWatch → 대시보드**에서 `cd-pg-dashboard`를 선택하고 [[삭제]]를 클릭합니다.

### 태스크 2: 인스턴스 중지

5. **RDS 콘솔 → 데이터베이스**에서 `cd-pg-1234`를 선택하고 [[작업]] → **일시적으로 중지**를 클릭합니다.
6. 상태가 **중지 중 → 중지됨**으로 바뀌는지 확인합니다.

✅ **리소스 정리 완료**: 실습 스키마·경보·대시보드를 지우고 인스턴스를 중지했습니다.

## 💡 핵심 포인트 정리

📏
**모니터링은 베이스라인부터**
평소 값을 알아야 이상을 알아챌 수 있습니다. 기준 수치는 출발점일 뿐입니다.

🖥️
**4대 자원 = CPU·메모리·디스크·네트워크**
각 자원에 대응하는 RDS 지표를 묶어서 보고, 원인은 실행 계획으로 확인합니다.

🚨
**CloudWatch 경보**
임계값을 넘으면 상태가 ALARM으로 바뀌고, SNS로 담당자에게 알릴 수 있습니다.

## 코랩에서 실행할 경우

교안 Drive의 `CD9-3_RDS_PostgreSQL_CloudWatch_모니터링실습.ipynb`는 부하 실험과 CloudWatch 지표 조회·그래프·대시보드·경보를 Python(boto3)으로 자동화합니다. 9-2 코랩 노트북으로 만든 실습 인스턴스(`cd9-postgres17-lab`)를 기본으로 쓰며, 보안 비밀 `RDS_INSTANCE_ID`를 `cd-pg-1234`로 지정하면 수업용 인스턴스를 쓸 수 있습니다.

| 가이드 태스크 | 코랩 셀 | 실행 위치 |
|---|---|---|
| 준비 | 1~3번: 설치, 보안 비밀, 코랩 IP 등록·SSL 연결 | 코랩 → AWS·RDS |
| 태스크 1 | 4번: 16개 지표 기준선 조회 | 코랩 → CloudWatch |
| 태스크 2 | 6~11번: 전용 스키마 데이터, CPU·정렬 spill·쓰기·네트워크·연결 수 실험 | 코랩 → RDS |
| 태스크 2.5 | 12번: 지표 재조회와 실험 구간 그래프 | 코랩 → CloudWatch |
| 태스크 3 | 13~14번: 대시보드, 학습용 경보 6개(알림 발송 없음) | 코랩 → CloudWatch |
| 정리 | 16번: 삭제 플래그를 켜고 실행해 경보·대시보드·전용 스키마 삭제 | 코랩 → AWS |

> [!WARNING] 권한과 비용
>
> AWS 키와 DB 암호는 **코랩 보안 비밀**에만 둡니다. 노트북 기본값은 아무것도 지우지 않으므로, 실습 후 16번 셀의 삭제 플래그를 켜서 실행하거나 콘솔에서 경보·대시보드를 직접 지우고, 인스턴스를 중지합니다.
