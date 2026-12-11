---
title: 'RDS PostgreSQL 설치와 dvdrental 복원'
week: 2
session: 2
awsServices:
  - Amazon RDS for PostgreSQL
  - Amazon VPC
learningObjectives:
  - RDS PostgreSQL 인스턴스를 만들 수 있습니다.
  - pgAdmin 4로 RDS PostgreSQL에 연결할 수 있습니다.
  - 실습용 dvdrental 데이터베이스를 복원할 수 있습니다.
---

> [!TIP]
> 이 실습에서는 학기 내내 쓸 **RDS PostgreSQL 인스턴스**를 만들고, 내 PC에 설치한 **pgAdmin 4**로 접속한 뒤 실습용 **dvdrental** 데이터베이스를 복원합니다. 3주차부터 7주차까지의 모든 SQL 실습이 오늘 만든 환경에서 진행되므로 단계를 빠짐없이 따라 합니다.

> [!DOWNLOAD]
> - `dvdrental.tar`: 실습용 샘플 DB 백업 파일(수업 자료실에서 내려받습니다. 원본은 PostgreSQL 튜토리얼 샘플 DB의 `dvdrental.zip` 압축을 푼 파일입니다)
> - pgAdmin 4: [pgadmin.org/download](https://www.pgadmin.org/download/)에서 OS에 맞는 버전 설치
>
> 사전 구축되는 AWS 리소스는 없습니다.

> [!CONCEPT] 오늘 만드는 실습 환경
>
> - **RDS PostgreSQL 인스턴스**: AWS가 관리하는 PostgreSQL 서버. 접속 주소는 **엔드포인트**(예: `cd-pg-1234.xxxx.ap-northeast-2.rds.amazonaws.com`)
> - **보안 그룹**: 인스턴스 앞 방화벽. PostgreSQL 기본 포트 **5432**를 **내 IP**에서만 열어 줍니다
> - **퍼블릭 액세스**: 내 PC(인터넷)에서 접속하려면 **예**로 설정해야 합니다. 운영 환경에서는 보통 **아니요**로 두고 같은 VPC 안에서만 접속합니다
> - **pgAdmin 4**: PostgreSQL용 GUI 클라이언트. SQL 실행, 백업·복원, ERD 보기를 지원합니다

> [!ARCHITECTURE] 실습 아키텍처 다이어그램 - pgAdmin 4에서 RDS PostgreSQL 접속
>
> ```
> [내 PC: pgAdmin 4] --인터넷, TCP 5432--> [보안 그룹: 내 IP만 허용]
>                                               |
>                         [기본 VPC / 퍼블릭 서브넷 / 단일 AZ]
>                                               |
>                         [RDS PostgreSQL db.t3.micro, 20GB gp3]
>                            └─ 데이터베이스: postgres, dvdrental
> ```

## 실습 시작 전 · 계정과 콘솔 준비

교안 `02-2_AWS RDS PostgreSQL설치`의 설치 단계(1~끝)를 보면서 진행합니다.

1. [AWS Management Console](https://console.aws.amazon.com/)에 로그인합니다.
2. 오른쪽 위 리전을 **아시아 태평양(서울) ap-northeast-2**로 맞춥니다.
3. 내 PC에 pgAdmin 4가 설치되어 있는지 확인합니다. 없으면 위 [!DOWNLOAD]의 주소에서 설치합니다(Windows는 기본 옵션으로 [[Next]]만 눌러도 됩니다).
4. `dvdrental.tar` 파일을 바탕 화면 등 찾기 쉬운 곳에 둡니다. `.zip`으로 받았다면 압축을 풀어 `.tar` 파일을 꺼냅니다.

> [!NOTE] 이름 규칙
>
> 인스턴스 식별자에는 학번 뒤 4자리를 붙입니다. 이 가이드에서는 `cd-pg-1234`를 예로 씁니다.

## 태스크 1: RDS PostgreSQL 인스턴스 만들기

### 1.1 엔진과 템플릿

1. 상단 검색창에 `RDS`를 입력하고 **Aurora and RDS** 콘솔을 엽니다.
2. 왼쪽 메뉴 **데이터베이스** → [[데이터베이스 생성]]을 클릭합니다.
3. **데이터베이스 생성 방식 선택**에서 **표준 생성**을 선택합니다.
4. **엔진 옵션**에서 **PostgreSQL**을 선택하고, **엔진 버전**은 기본값(PostgreSQL 17.x)을 유지합니다.
5. **템플릿**에서 **프리 티어**를 선택합니다. 프리 티어가 보이지 않는 계정은 **개발/테스트**를 선택합니다.
6. **가용성 및 내구성**은 **단일 AZ DB 인스턴스 배포**를 선택합니다.

### 1.2 설정과 인스턴스 사양

7. **DB 인스턴스 식별자**에 `cd-pg-1234`를 입력합니다. 이 값은 리전 안에서 고유해야 합니다.
8. **마스터 사용자 이름**은 `postgres`를 그대로 둡니다.
9. **자격 증명 관리**는 **자체 관리**를 선택하고, **마스터 암호**와 **암호 확인**에 8자 이상의 암호를 입력합니다.

> [!WARNING]
> 마스터 암호는 다시 볼 수 없습니다. 개인 메모장에 따로 적어 두고, 과제 캡처나 코드에는 넣지 않습니다.

10. **DB 인스턴스 클래스**는 **버스터블 클래스**에서 `db.t3.micro`(또는 `db.t4g.micro`)를 선택합니다.
11. **스토리지 유형**은 **범용 SSD(gp3)**, **할당된 스토리지**는 `20` GiB로 둡니다.
12. **스토리지 자동 조정**은 체크를 해제합니다. 실습 데이터는 20GiB로 충분합니다.

### 1.3 연결

13. **컴퓨팅 리소스**는 **EC2 컴퓨팅 리소스에 연결 안 함**을 선택합니다.
14. **Virtual Private Cloud(VPC)**는 **Default VPC**를 선택합니다.
15. **퍼블릭 액세스**는 **예**를 선택합니다.
16. **VPC 보안 그룹(방화벽)**은 **새로 생성**을 선택하고 이름에 `cd-pg-sg-1234`를 입력합니다.
17. **가용 영역**은 **기본 설정 없음**, **데이터베이스 포트**는 `5432`를 그대로 둡니다.

> [!NOTE] 새 보안 그룹의 규칙
>
> 콘솔에서 보안 그룹을 **새로 생성**하면 RDS가 **지금 접속한 PC의 IP**를 5432 포트 인바운드 규칙으로 자동 추가합니다. 집과 학교처럼 IP가 바뀌는 곳에서 접속하면 태스크 2에서 규칙을 고쳐야 합니다.

### 1.4 추가 구성과 생성

18. **데이터베이스 인증**은 **암호 인증**을 그대로 둡니다.
19. **모니터링**의 **Performance Insights**는 기본값을 유지합니다.
20. **추가 구성**을 펼쳐 **초기 데이터베이스 이름**은 비워 둡니다(기본 DB `postgres`가 만들어집니다).
21. **백업**의 **자동 백업 활성화**는 체크된 상태로 두고 **백업 보존 기간**을 `1`일로 줄입니다. 9-2 차시의 복원 실습에 사용합니다.
22. 맨 아래 **월별 예상 요금**을 확인한 뒤 [[데이터베이스 생성]]을 클릭합니다.

> [!OUTPUT]
> ```
> 데이터베이스 cd-pg-1234 생성 중
> 상태: 생성 중 → 백업 중 → 사용 가능 (약 5~10분)
> ```

23. 상태가 **사용 가능**이 될 때까지 기다립니다. 기다리는 동안 태스크 2를 미리 확인합니다.

✅ **태스크 완료**: RDS PostgreSQL 인스턴스를 만들었습니다.

## 태스크 2: 엔드포인트와 인바운드 규칙 확인

24. **데이터베이스** 목록에서 `cd-pg-1234`를 클릭합니다.
25. **연결 & 보안** 탭에서 **엔드포인트**와 **포트(5432)**를 확인하고 엔드포인트를 복사해 둡니다.
26. 같은 탭의 **VPC 보안 그룹** 아래 `cd-pg-sg-1234 (sg-...)` 링크를 클릭합니다.
27. 보안 그룹 화면 아래 **인바운드 규칙** 탭에서 **유형** `PostgreSQL`, **포트 범위** `5432`, **소스**가 내 IP(`x.x.x.x/32`)인 규칙이 있는지 확인합니다.
28. 규칙이 없거나 IP가 바뀌었다면 [[인바운드 규칙 편집]] → [[규칙 추가]]에서 **유형** `PostgreSQL`, **소스** `내 IP`를 선택하고 [[규칙 저장]]을 클릭합니다.

> [!NOTE] 확인 기준
>
> 엔드포인트가 `cd-pg-1234.`으로 시작해 `.ap-northeast-2.rds.amazonaws.com`으로 끝나고, 인바운드 규칙에 5432 포트가 내 IP(`/32`)로 열려 있으면 됩니다.

✅ **태스크 완료**: 접속 주소와 방화벽 규칙을 확인했습니다.

## 태스크 3: pgAdmin 4로 RDS에 연결

29. pgAdmin 4를 실행합니다. 처음 실행하면 pgAdmin용 마스터 암호를 정하라는 창이 뜹니다. 이 암호는 RDS 암호와 다른, pgAdmin 자체 잠금 암호입니다.
30. 왼쪽 **Object Explorer**의 **Servers**를 마우스 오른쪽 버튼으로 클릭하고 **Register → Server...**를 선택합니다.
31. **General** 탭의 **Name**에 `postgresqlLab`을 입력합니다.
32. **Connection** 탭에 다음과 같이 입력합니다.

| 항목 | 값 |
|---|---|
| Host name/address | 태스크 2에서 복사한 엔드포인트 |
| Port | `5432` |
| Maintenance database | `postgres` |
| Username | `postgres` |
| Password | 1.2에서 정한 마스터 암호 |
| Save password? | 개인 PC면 켬, 공용 PC면 끔 |

33. [[Save]]를 클릭합니다.

> [!OUTPUT]
> ```
> Servers
> └─ postgresqlLab
>    ├─ Databases (2)
>    │  ├─ postgres
>    │  └─ rdsadmin
>    ├─ Login/Group Roles
>    └─ Tablespaces
> ```

> [!NOTE] 확인 기준
>
> `postgresqlLab` 아래에 **Databases**가 펼쳐지면 접속에 성공한 것입니다. `rdsadmin`은 RDS가 관리용으로 쓰는 DB이므로 건드리지 않습니다.

✅ **태스크 완료**: pgAdmin 4로 RDS PostgreSQL에 접속했습니다.

## 태스크 4: dvdrental 데이터베이스 만들고 복원

### 4.1 빈 데이터베이스 생성

34. `postgresqlLab` → **Databases**를 마우스 오른쪽 버튼으로 클릭하고 **Create → Database...**를 선택합니다.
35. **Database**에 `dvdrental`, **Owner**는 `postgres`를 선택하고 [[Save]]를 클릭합니다.

### 4.2 백업 파일 복원

36. 새로 생긴 `dvdrental`을 마우스 오른쪽 버튼으로 클릭하고 **Restore...**를 선택합니다.
37. **Format**은 **Custom or tar**를 선택합니다.
38. **Filename** 오른쪽 폴더 아이콘을 누르고, 파일 선택 창 오른쪽 아래 형식을 **All Files**로 바꾼 뒤 `dvdrental.tar`를 선택합니다.
39. **Role name**은 `postgres`를 선택하고 [[Restore]]를 클릭합니다.

> [!OUTPUT]
> ```
> Restoring backup on the server 'postgres@postgresqlLab'
> Process started ... Successfully completed.
> ```

40. `dvdrental`을 마우스 오른쪽 버튼으로 클릭하고 **Refresh**를 선택한 뒤 **Schemas → public → Tables**를 펼칩니다.

### 4.3 SQL로 복원 확인

41. `dvdrental`을 선택한 상태에서 상단 메뉴 **Tools → Query Tool**을 엽니다.
42. 아래 SQL을 입력하고 [[F5]] 또는 ▶ 버튼으로 실행합니다.

```sql
SELECT current_database(), version();

SELECT count(*) AS table_count
FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE';

SELECT (SELECT count(*) FROM film)     AS film,
       (SELECT count(*) FROM customer) AS customer,
       (SELECT count(*) FROM rental)   AS rental,
       (SELECT count(*) FROM payment)  AS payment;
```

> [!OUTPUT]
> ```
> current_database | version
> dvdrental        | PostgreSQL 17.x on x86_64-pc-linux-gnu ...
>
> table_count
> 15
>
> film | customer | rental | payment
> 1000 |      599 |  16044 |   14596
> ```

> [!NOTE] 확인 기준
>
> 테이블이 15개이고 `film` 1000건, `customer` 599건, `rental` 16044건, `payment` 14596건이면 복원이 완전히 된 것입니다.

✅ **태스크 완료**: 실습용 dvdrental 데이터베이스를 RDS에 복원했습니다.

> [!TROUBLESHOOTING]
>
> | 증상 | 원인 | 확인·해결 |
> |---|---|---|
> | pgAdmin에서 `connection timeout expired` | 퍼블릭 액세스가 아니요, 또는 인바운드 규칙의 IP가 현재 IP와 다름 | **수정**에서 퍼블릭 액세스를 **예**로 바꾸고, 태스크 2의 28번 단계로 **내 IP** 규칙을 다시 추가 |
> | `password authentication failed for user "postgres"` | 마스터 암호 오타 | RDS 콘솔 **수정 → 마스터 암호 변경**으로 새 암호를 정하고 **즉시 적용** |
> | Restore 창에서 `dvdrental.tar`가 안 보임 | 파일 형식 필터 | 파일 선택 창 형식을 **All Files**로 변경 |
> | Restore 중 `pg_restore: error: ... input file does not appear to be a valid archive` | `.zip`을 풀지 않았거나 Format 잘못 선택 | 압축을 풀어 `.tar`를 고르고 Format을 **Custom or tar**로 선택 |
> | Restore가 `utility not found` 오류 | pgAdmin의 Binary path 미설정 | **File → Preferences → Paths → Binary paths**에서 PostgreSQL 17 경로를 pgAdmin 설치 폴더의 `runtime`으로 지정 |
> | 학교 와이파이에서만 접속이 안 됨 | 학교 네트워크가 5432 포트를 막음 | 휴대폰 테더링으로 접속하거나, 아래 대체 환경을 사용 |

> [!NOTE] 대체 환경: 내 PC에 PostgreSQL 설치
>
> AWS를 쓸 수 없을 때는 교안 `02_로컬_postgresql설치 후 실습환경만들기`를 따라 [postgresql.org/download](https://www.postgresql.org/download/)에서 PostgreSQL을 설치하고, pgAdmin에서 **Host** `localhost`로 서버를 등록한 뒤 태스크 4를 똑같이 진행합니다. Windows는 [[Windows]] + [[R]] → `services.msc`에서 `postgresql-x64-17` 서비스가 **실행 중**인지 확인합니다.

## 리소스 정리

> [!WARNING]
> 이 인스턴스는 **7주차까지 계속 사용**하므로 삭제하지 않습니다. 대신 수업이 끝날 때마다 **반드시 중지**합니다. 실행 중인 시간만큼 인스턴스 요금이 나갑니다.

### 태스크 1: 인스턴스 일시 중지

1. **RDS 콘솔 → 데이터베이스**에서 `cd-pg-1234`를 선택합니다.
2. [[작업]] → **일시적으로 중지**를 클릭합니다.
3. **스냅샷 생성** 여부는 **아니요**로 두고 [[지금 중지]]를 클릭합니다.
4. 다음 수업 시작 때 [[작업]] → **시작**을 클릭하고, 상태가 **사용 가능**이 되면 pgAdmin에서 접속합니다.

> [!IMPORTANT]
> 중지한 RDS 인스턴스는 **7일 뒤 자동으로 다시 시작**됩니다. 다음 수업이 7일 뒤라면 수업 직후 다시 중지합니다. 학기가 끝나면 [환경 설정](/setup)의 **리소스 삭제** 순서대로 인스턴스를 삭제합니다.

✅ **리소스 정리 완료**: 인스턴스를 중지해 두었습니다.

## 💡 핵심 포인트 정리

🐘
**RDS PostgreSQL 한 대로 한 학기**
단일 AZ, db.t3.micro, 20GiB gp3로 만들고 수업 후에는 중지합니다.

🔓
**접속의 세 조건**
엔드포인트, 퍼블릭 액세스 예, 보안 그룹 5432 내 IP 허용이 모두 맞아야 합니다.

📦
**dvdrental 복원 확인**
테이블 15개와 film 1000·customer 599건으로 복원 결과를 검증합니다.
