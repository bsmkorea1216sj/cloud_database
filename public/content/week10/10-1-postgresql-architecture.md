---
title: 'PostgreSQL 아키텍처와 SQL 처리 과정'
week: 10
session: 1
awsServices:
  - Amazon RDS for PostgreSQL
learningObjectives:
  - PostgreSQL 아키텍처의 다섯 구성 요소와 각각의 역할을 설명할 수 있습니다.
  - 공유 메모리와 지역 메모리, 주요 백그라운드 프로세스의 역할을 구분할 수 있습니다.
  - SQL 한 문장이 파서·분석기·재작성기·플래너·실행기를 거쳐 처리되는 과정을 설명할 수 있습니다.
---

> [!TIP]
> 수천만 건이 쌓인 데이터베이스에서 조회를 빠르게 하려면 DB가 SQL을 **어떻게** 처리하는지 알아야 합니다. 자동차 구조를 알아야 잘 운전하고 정비할 수 있는 것과 같습니다. 이 차시에서는 PostgreSQL을 다섯 부분으로 나눠 살펴보고, SQL 한 문장이 결과가 되기까지의 5단계를 따라갑니다. 9-3에서 본 `work_mem`, 9-1의 잠금, 다음 차시의 인덱스가 모두 이 구조 위에서 움직입니다. 교안 `10-1_Postgresql architecture(아키텍쳐)`를 함께 봅니다.

## 1. 전체 구조 한눈에 보기

```
(1) Client Processes        (2) Server Processes        (3) System Memory
 앱 · pgAdmin · psql  ──연결──▶ Postmaster ──생성──▶ Backend   Shared: shared_buffers, WAL buffers, CLOG, Lock
 (libpq/JDBC/psycopg)        (연결마다 1개 프로세스)       Local : work_mem, maintenance_work_mem, temp_buffers
                                    │
                    (4) Background Processes                    (5) Storage Manager
       background writer · checkpointer · WAL writer          buffer · file · transaction ·
       autovacuum · archiver · stats · logger · WAL sender     index · heap 관리 → 데이터 파일
```

클라이언트가 접속하면 Postmaster가 그 연결만 전담하는 **백엔드 프로세스**를 만들고, 백엔드들은 **공유 메모리**로 데이터를 캐싱합니다. 무대 뒤에서는 **백그라운드 프로세스**가 로그 기록·디스크 쓰기·정리를 맡고, **저장소 관리자**가 실제 파일을 읽고 씁니다.

## 2. 클라이언트와 서버 프로세스

| 구성 요소 | 역할 | 식당 비유 |
|---|---|---|
| 클라이언트 프로세스 | SQL을 보내고 결과를 받는 프로그램(pgAdmin, 웹 앱의 DB 드라이버). DB 엔진의 일부는 아님 | 주문을 전달하는 웨이터 |
| Postmaster | 서버가 시작될 때 가장 먼저 실행. 연결 요청을 받고 인증 후 백엔드 생성, 전체 프로세스 관리 | 주방장 |
| 백엔드(postgres) | 한 연결의 SQL을 실제로 실행하고 트랜잭션을 관리 | 손님마다 배정된 요리사 |

| 클라이언트 라이브러리 | 설명 |
|---|---|
| libpq | PostgreSQL 공식 C 라이브러리, 많은 드라이버의 바탕 |
| JDBC / ODBC | Java / 범용 표준 연결 인터페이스 |
| libpqxx | C++용 고수준 라이브러리 |
| psycopg | Python 라이브러리(9-1, 코랩 실습에서 사용) |

> [!CONCEPT] 연결마다 프로세스를 만들면 무엇이 좋고 무엇이 나쁠까?
>
> 각 연결이 독립 프로세스라 하나가 비정상 종료되어도 다른 연결에 영향이 적습니다(격리). 대신 연결이 늘수록 메모리와 CPU가 많이 들어 `max_connections`로 상한을 둡니다. 웹 서비스처럼 연결이 자주 생겼다 사라지면 **연결 풀**(PgBouncer, Amazon RDS Proxy)을 앞에 둡니다.

## 3. 시스템 메모리

| 구분 | 주요 영역 | 역할 |
|---|---|---|
| 공유 메모리 | `shared_buffers` | 테이블·인덱스 페이지(8KB)를 캐싱해 디스크 I/O를 줄임. 변경된 페이지(dirty page)는 나중에 디스크에 기록 |
| | WAL buffers | 변경 기록(WAL)을 파일에 쓰기 전 잠시 모아 둠 |
| | CLOG buffers, Lock space | 트랜잭션 커밋 상태, 잠금 정보(9-1의 `pg_locks`) |
| 지역(백엔드별) 메모리 | `work_mem` | 정렬·해시 연산 공간. 부족하면 디스크 임시 파일 사용(9-3의 external merge) |
| | `maintenance_work_mem` | VACUUM, CREATE INDEX 같은 유지 작업 공간 |
| | `temp_buffers` | 임시 테이블 공간 |

> [!NOTE] RDS의 기본값
>
> RDS는 인스턴스 메모리에 비례해 파라미터 기본값을 정합니다. 예를 들어 `shared_buffers`는 메모리의 약 25%, `max_connections`는 메모리 크기에 따라 계산됩니다. 값을 바꾸려면 **사용자 지정 파라미터 그룹**을 만들어 인스턴스에 연결합니다(기본 파라미터 그룹은 수정할 수 없음).

## 4. 백그라운드 프로세스와 WAL

| 프로세스 | 하는 일 |
|---|---|
| Background Writer | 공유 버퍼의 dirty page를 조금씩 미리 디스크에 기록 |
| Checkpointer | 정해진 시점(체크포인트)에 모든 dirty page를 기록해 메모리와 디스크를 맞춤 |
| WAL Writer | WAL 버퍼를 WAL 파일에 계속 기록해 커밋 내구성 보장 |
| Autovacuum | UPDATE·DELETE로 생긴 죽은 행(dead tuple)을 정리하고 통계 갱신 |
| Archiver | 다 쓴 WAL 파일을 보관 위치로 복사(백업·PITR용) |
| Stats / Logger | 사용 통계 수집, 오류·경고를 로그 파일에 기록 |
| WAL Sender / Receiver | 복제본으로 WAL을 보내고 받음(읽기 복제본, 다중 AZ) |

> [!CONCEPT] 왜 데이터보다 로그를 먼저 쓸까?
>
> **WAL(Write-Ahead Log)**은 데이터 파일을 바꾸기 **전에** 변경 내용을 로그에 먼저 기록하는 방식입니다. 커밋 시점에는 작은 순차 쓰기(로그)만 디스크에 확실히 남기면 되므로 빠르고, 서버가 갑자기 꺼져도 재시작할 때 WAL을 다시 적용해 커밋된 변경을 복구합니다(ACID의 지속성). 9-2의 시점 복원(PITR)과 9-3의 `TransactionLogsDiskUsage` 지표도 이 WAL을 바탕으로 합니다. UPDATE를 해도 바로 공간이 줄지 않고 VACUUM이 필요한 이유는 PostgreSQL이 행을 고쳐 쓰지 않고 **새 버전을 추가(MVCC)**하기 때문입니다.

## 5. 저장소 관리자

| 관리자 | 역할 |
|---|---|
| Buffer Manager | 자주 쓰는 페이지를 메모리에 두고 디스크↔메모리 이동 관리 |
| File Manager | 데이터 파일 생성·열기·닫기, 공간 할당 |
| Transaction Manager | 변경이 일관되고 지속적으로 기록되게 함 |
| Page Layout | 8KB 페이지 안의 데이터 구조와 형식 정의 |
| Heap / Index Manager | 테이블(heap)의 행 공간, 인덱스의 생성·갱신·공간 관리 |

## 6. SQL 처리 5단계

| 단계 | 하는 일 | 예: `SELECT title FROM film WHERE rating = 'R' ORDER BY title;` |
|---|---|---|
| ① Parser | 문법 검사 후 파스 트리 생성 | `SELECT`·`FROM`·`WHERE`·`ORDER BY` 구조로 분해, 오타면 `syntax error` |
| ② Analyzer (Traffic Cop) | 의미 분석: 테이블·열·함수·자료형이 실제로 있는지 확인해 쿼리 트리 생성. 단순 명령은 바로 실행기로 | `film`, `rating` 존재 확인, 없으면 `column ... does not exist` |
| ③ Rewriter | 뷰·룰을 적용해 쿼리 트리 변환 | 뷰를 조회했다면 뷰 정의(기본 테이블 쿼리)로 바뀜 |
| ④ Planner/Optimizer | 가능한 실행 방법의 비용을 통계로 추정해 가장 싼 계획 선택 | 전체 스캔 vs 인덱스 스캔, 정렬 방식 결정 |
| ⑤ Executor | 계획대로 테이블·인덱스를 읽고 필터·정렬·집계 후 결과 반환 | 행을 읽어 `rating = 'R'`만 남기고 `title`로 정렬 |

플래너가 고려하는 것은 **사용 가능한 인덱스, 테이블 크기, 데이터 통계(열의 고유값 수 등), 메모리 설정**입니다. 통계가 오래되면 잘못된 계획을 고를 수 있어 `ANALYZE`(autovacuum이 자동 실행)가 중요합니다.

> [!CONCEPT] SQL은 쓴 순서대로 실행될까?
>
> 아닙니다. 논리적 처리 순서는 다음과 같습니다. 그래서 `WHERE`에서는 `SELECT`의 별칭을 쓸 수 없지만 `ORDER BY`에서는 쓸 수 있습니다.
>
> | 절 | 작성 순서 | 처리 순서 |
> |---|---|---|
> | SELECT | 1 | 6 |
> | FROM | 2 | 1 |
> | JOIN | 3 | 2 |
> | WHERE | 4 | 3 |
> | GROUP BY | 5 | 4 |
> | HAVING | 6 | 5 |
> | ORDER BY | 7 | 7 |
> | LIMIT | 8 | 8 |
>
> 식 안의 연산은 괄호 → 곱셈·나눗셈·나머지 → 덧셈·뺄셈 → 비교 → 논리(NOT, AND, OR) 순입니다.

## 7. 실습: 내 RDS에서 구조 확인하기

이 실습은 콘솔의 설정 조회와 조회 SQL만 하므로 추가 비용이 없습니다(인스턴스 실행 시간 제외). 인스턴스가 중지되어 있으면 SQL 부분은 다음 차시에 함께 해도 됩니다.

### 태스크 1: 파라미터 그룹에서 메모리 설정 보기

1. **RDS 콘솔 → 파라미터 그룹**에서 `default.postgres17`을 클릭합니다.
2. 검색창에 `shared_buffers`, `work_mem`, `max_connections`를 차례로 입력하고 **값** 열을 기록합니다.

> [!NOTE] 확인 기준
>
> `shared_buffers` 값이 `{DBInstanceClassMemory/32768}`처럼 **수식**으로 보입니다. 인스턴스 메모리에 따라 자동 계산된다는 뜻입니다(단위는 8KB 페이지).

### 태스크 2: SQL로 프로세스와 메모리 확인

3. `cd-pg-1234`를 시작하고 pgAdmin Query Tool에서 실행합니다.

```sql
SHOW shared_buffers;
SHOW work_mem;

-- 지금 떠 있는 프로세스 종류
SELECT backend_type, count(*)
FROM pg_stat_activity
GROUP BY backend_type
ORDER BY 2 DESC;

-- 쿼리 처리 단계 중 ④ 플래너의 선택 보기
EXPLAIN SELECT title FROM film WHERE rating = 'R' ORDER BY title;
```

> [!NOTE] 확인 기준
>
> `backend_type`에 `client backend`(내 pgAdmin 연결 등)와 함께 `autovacuum launcher`, `background writer`, `checkpointer`, `walwriter` 같은 백그라운드 프로세스가 보입니다. `EXPLAIN` 결과의 `Sort`와 `Seq Scan on film`이 플래너가 고른 실행 계획입니다.

4. 실습 후 인스턴스를 **일시적으로 중지**합니다.

### 제출

| 항목 | 내용 |
|---|---|
| 파라미터 | `shared_buffers`, `work_mem`, `max_connections`의 파라미터 그룹 값과 `SHOW` 결과 |
| 프로세스 | `backend_type`별 개수 결과와, 그중 백그라운드 프로세스 2개의 역할 설명 |

✅ **실습 완료**: 파라미터 그룹과 시스템 뷰로 PostgreSQL 구조를 확인했습니다.

## 8. 확인 문제

1. 클라이언트 10개가 동시에 접속하면 서버에는 백엔드 프로세스가 몇 개 생기고, 연결이 매우 많아질 때의 대책은 무엇인가요?
2. 정렬 쿼리가 `work_mem`보다 큰 데이터를 다루면 어떤 일이 생기나요?
3. 존재하지 않는 열 이름을 쓴 SQL은 5단계 중 어디에서 오류가 나나요?

> [!NOTE] 정답 확인
>
> 1. 연결마다 1개씩 10개가 생깁니다. `max_connections`로 상한을 두고, 연결 풀(PgBouncer, RDS Proxy)로 연결을 재사용합니다.
> 2. 메모리에 다 담지 못해 디스크 임시 파일로 나눠 정렬(external merge)하므로 느려집니다.
> 3. ② 분석기(의미 분석)에서 `column ... does not exist` 오류가 납니다. 문법 자체가 틀리면 ① 파서에서 `syntax error`가 납니다.

## 💡 핵심 포인트 정리

🏗️
**5개 구성 요소**
클라이언트, 서버 프로세스(Postmaster·백엔드), 메모리(공유·지역), 백그라운드 프로세스, 저장소 관리자입니다.

📝
**WAL이 먼저**
변경을 로그에 먼저 남겨 커밋을 빠르고 안전하게 하고, 장애 후 복구합니다.

🧭
**SQL 5단계**
파서 → 분석기 → 재작성기 → 플래너 → 실행기. 성능은 플래너가 고른 실행 계획에 달려 있습니다.
