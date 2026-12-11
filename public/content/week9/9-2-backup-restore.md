---
title: '백업과 복원: SQL Dump와 RDS 스냅샷'
week: 9
session: 2
awsServices:
  - Amazon RDS for PostgreSQL
learningObjectives:
  - 백업과 복원이 필요한 이유를 데이터 안정성·비즈니스 연속성 관점에서 설명할 수 있습니다.
  - pgAdmin으로 dvdrental을 Custom 형식으로 백업하고 새 데이터베이스에 복원할 수 있습니다.
  - RDS 콘솔에서 수동 스냅샷을 만들고 새 인스턴스로 복원할 수 있습니다.
  - SQL Dump와 RDS 스냅샷의 장단점을 비교해 상황에 맞게 고를 수 있습니다.
---

> [!TIP]
> 장애·실수·해킹으로 데이터가 사라졌을 때 서비스를 되살리는 유일한 방법은 **미리 만들어 둔 백업**입니다. 이 차시에서는 두 가지 백업을 직접 만들고 복원합니다. 하나는 `pg_dump`로 DB 객체와 데이터를 파일로 꺼내는 **논리 백업(SQL Dump)**, 다른 하나는 RDS가 디스크 전체를 찍어 두는 **스냅샷**입니다.

> [!DOWNLOAD]
> 사전 준비: RDS 인스턴스 `cd-pg-1234`와 `dvdrental`, PC의 pgAdmin 4. 백업 파일은 내 PC에 저장합니다. 코랩으로 진행하려면 교안 Drive의 `CD9-2_RDS_PostgreSQL17_환경설정_백업복원.ipynb`를 씁니다.

> [!CONCEPT] 왜 백업할까?
>
> | 이유 | 설명 |
> |---|---|
> | 데이터 안정성 | 장애·오류·실수로 인한 데이터 손실에 대비 |
> | 비즈니스 연속성 | 빠른 복원으로 서비스 중단 시간을 최소화 |
> | 테스트·개발 | 운영 데이터 사본으로 새 기능을 안전하게 시험 |
> | 규정 준수 | 금융·의료 등은 정기 백업과 복원 절차가 의무 |

> [!ARCHITECTURE] 실습 아키텍처 다이어그램 - 두 가지 백업 경로
>
> ```
> ① 논리 백업:  [RDS cd-pg-1234 / dvdrental] --pg_dump--> [내 PC: dvdrental_full.backup] --pg_restore--> [같은 인스턴스 / dvdrental_restored]
> ② 스냅샷:    [RDS cd-pg-1234] --스냅샷 생성--> [cd-pg-1234-snap1 (S3에 저장)] --스냅샷 복원--> [새 인스턴스 cd-pg-1234-restored]
> ```

## 실습 시작 전 · 계정과 콘솔 준비

교안 `09-2_backup_restore`를 보면서 진행합니다.

1. [AWS Management Console](https://console.aws.amazon.com/)에 로그인하고 리전이 **아시아 태평양(서울) ap-northeast-2**인지 확인합니다.
2. **RDS → 데이터베이스**에서 `cd-pg-1234`가 **사용 가능**인지 확인합니다. **중지됨**이면 [[작업]] → **시작**을 클릭하고 3~5분 기다립니다.
3. pgAdmin 4를 실행하고 `postgresqlLab` 서버에 연결합니다.
4. Query Tool에서 `SELECT version();`을 실행해 서버의 PostgreSQL 주 버전(예: 17)을 기록합니다.

> [!IMPORTANT] pg_dump 버전
>
> pgAdmin의 백업은 PC에 함께 설치된 `pg_dump`를 사용합니다. **pg_dump 버전이 서버보다 낮으면** `server version mismatch` 오류로 실패합니다. pgAdmin 메뉴 **File → Preferences → Paths → Binary paths**에서 PostgreSQL 17 경로가 지정되어 있는지 확인하고, 없으면 [EDB 설치 프로그램](https://www.enterprisedb.com/downloads/postgres-postgresql-downloads)으로 PostgreSQL 17(Command Line Tools만 선택 가능)을 설치한 뒤 그 `bin` 폴더를 지정합니다.

## 태스크 1: SQL Dump로 백업하기

> [!CONCEPT] Plain과 Custom 형식
>
> | 항목 | Plain Text (`.sql`) | Custom (`.backup`) |
> |---|---|---|
> | 내용 | 사람이 읽을 수 있는 SQL 스크립트 | 압축된 이진 파일 |
> | 복원 도구 | `psql`로 전체 실행 | `pg_restore`(pgAdmin **Restore** 지원) |
> | 일부 테이블만 복원 | 어려움(스크립트 수정) | 가능(`--table`, `--schema`) |
> | 구조만/데이터만 복원 | 불가 | 가능(`--schema-only`, `--data-only`) |
> | 병렬 복원 | 불가 | 가능(`-j`) |
>
> 수업에서는 pgAdmin으로 백업과 복원을 모두 할 수 있는 **Custom**을 씁니다.

1. pgAdmin 트리에서 **dvdrental**을 마우스 오른쪽 버튼으로 클릭하고 **Backup...**을 선택합니다.
2. **General** 탭에서 아래처럼 입력합니다.

| 항목 | 값 |
|---|---|
| Filename | 폴더 아이콘으로 내 문서 등을 고르고 `dvdrental_full.backup` |
| Format | `Custom` |
| Encoding | `UTF8` |
| Role name | 비워 둠 |

3. **Data Options** 탭에서 **Sections**의 Pre-data·Data·Post-data가 모두 켜져 있는지 확인하고, **Do not save**의 **Owner**를 켭니다(다른 서버에 복원할 때 소유자 오류를 막습니다).
4. [[Backup]]을 클릭합니다. 오른쪽 아래 **Processes** 알림에서 상태가 **Successfully completed**가 될 때까지 기다립니다.
5. 탐색기에서 `dvdrental_full.backup` 파일이 생겼는지, 크기가 수 MB인지 확인합니다.

> [!NOTE] 확인 기준
>
> **Tools → Processes**(또는 알림의 **View Processes**)에서 실행된 명령이 `pg_dump ... --format=c ... --file ".../dvdrental_full.backup" "dvdrental"` 형태로 보이면, pgAdmin이 내부적으로 `pg_dump`를 실행한 것입니다.

✅ **태스크 완료**: dvdrental 전체를 Custom 형식 파일로 백업했습니다.

## 태스크 2: 새 데이터베이스에 복원하기

6. 트리에서 **postgresqlLab → Databases**를 마우스 오른쪽 버튼으로 클릭하고 **Create → Database...**를 선택해 이름 `dvdrental_restored`로 만듭니다.
7. `dvdrental_restored`를 마우스 오른쪽 버튼으로 클릭하고 **Restore...**를 선택합니다.
8. **Format**은 `Custom or tar`, **Filename**은 태스크 1의 `dvdrental_full.backup`을 고릅니다. **Data Options** 탭의 **Do not save**에서 **Owner**를 켭니다.
9. [[Restore]]를 클릭하고 **Successfully completed**를 확인합니다.
10. `dvdrental_restored`에서 Query Tool을 열어 원본과 행 수를 비교합니다.

```sql
SELECT 'film' AS t, count(*) FROM film
UNION ALL SELECT 'customer', count(*) FROM customer
UNION ALL SELECT 'rental',   count(*) FROM rental
UNION ALL SELECT 'payment',  count(*) FROM payment;
```

> [!OUTPUT]
> ```
>     t     | count
> ----------+-------
>  film     |  1000
>  customer |   599
>  rental   | 16044
>  payment  | 14596
> ```

> [!NOTE] 확인 기준
>
> 원본 `dvdrental`과 행 수가 같으면 성공입니다. 이전 차시에서 `dvdrental`에 실습 테이블을 남겨 두었다면 그 테이블도 함께 복원된 것을 트리에서 볼 수 있습니다. 복원 중 `role "..." does not exist` 같은 경고가 보이면 8번의 **Owner** 옵션을 켰는지 확인합니다.

11. (선택) 특정 테이블만 복원해 봅니다. **Create → Database...**로 `dvdrental_partial`을 만든 뒤 **Restore...**의 **Objects** 탭(또는 **Options → Table**)에서 `film` 한 개만 골라 복원하고, 트리에 `film`만 생겼는지 확인합니다.

✅ **태스크 완료**: 백업 파일로 새 데이터베이스를 만들고 원본과 같은지 확인했습니다.

## 태스크 3: RDS 스냅샷 만들기

12. **RDS 콘솔 → 데이터베이스**에서 `cd-pg-1234`를 선택하고 [[작업]] → **스냅샷 생성**을 클릭합니다.
13. **스냅샷 이름**에 `cd-pg-1234-snap1`을 입력하고 [[스냅샷 생성]]을 클릭합니다.
14. 왼쪽 메뉴 **스냅샷 → 수동** 탭에서 상태가 **생성 중 → 사용 가능**으로 바뀔 때까지 기다립니다(수 분).

> [!CONCEPT] 자동 백업과 수동 스냅샷
>
> RDS는 생성 시 설정한 **백업 보존 기간**(기본 7일, 2-2에서 1일로 줄였다면 1일) 동안 매일 자동 백업과 트랜잭션 로그를 보관해, 그 기간 안의 **원하는 시점으로 복원(PITR)**할 수 있습니다. 자동 백업은 인스턴스를 삭제하면 함께 지워지지만, **수동 스냅샷은 직접 지울 때까지 남습니다.** 스냅샷은 S3에 저장되며 저장 용량만큼 비용이 듭니다.

✅ **태스크 완료**: 인스턴스 전체를 스냅샷으로 보존했습니다.

## 태스크 4: 스냅샷으로 새 인스턴스 복원하기

> [!WARNING] 비용
>
> 복원하면 인스턴스가 **하나 더** 생깁니다. 프리 티어 750시간은 모든 인스턴스 사용 시간을 합친 값이므로 두 대를 동시에 켜 두면 두 배로 소모됩니다. 확인이 끝나면 태스크 4의 마지막 단계와 리소스 정리를 반드시 진행합니다.

15. **스냅샷 → 수동**에서 `cd-pg-1234-snap1`을 선택하고 [[작업]] → **스냅샷 복원**을 클릭합니다.
16. 아래처럼 설정하고 나머지는 기본값으로 둡니다.

| 항목 | 값 |
|---|---|
| DB 인스턴스 식별자 | `cd-pg-1234-restored` |
| 배포 옵션 | 단일 AZ DB 인스턴스 |
| 인스턴스 구성 | 버스터블 클래스 `db.t3.micro`(또는 `db.t4g.micro`) |
| 퍼블릭 액세스 | 예 |
| VPC 보안 그룹 | **기존 항목 선택** → `cd-pg-sg-1234`(기본 보안 그룹은 제거) |

17. [[DB 인스턴스 복원]]을 클릭하고 상태가 **사용 가능**이 될 때까지 기다립니다(10~20분).
18. 새 인스턴스의 **연결 & 보안** 탭에서 **엔드포인트**를 복사합니다. 원본과 다른 주소입니다.
19. pgAdmin에서 **Servers → Register → Server...**로 이름 `restoredLab`, **Connection** 탭의 Host에 새 엔드포인트, 사용자 `postgres`, 원본과 같은 암호로 등록합니다.
20. `restoredLab → Databases → dvdrental`에서 10번의 행 수 비교 SQL을 실행합니다.

> [!NOTE] 확인 기준
>
> 스냅샷은 인스턴스 전체를 복제하므로 `dvdrental`뿐 아니라 태스크 2에서 만든 `dvdrental_restored`(스냅샷 생성 전에 만들었다면)도 함께 보입니다. 행 수가 원본과 같으면 성공입니다.

21. 확인이 끝나면 **RDS → 데이터베이스**에서 `cd-pg-1234-restored`를 선택하고 [[작업]] → **삭제**를 클릭합니다. **최종 스냅샷 생성**과 **자동 백업 보존**은 체크 해제하고, 확인 문구 `delete me`를 입력해 삭제합니다. pgAdmin의 `restoredLab` 서버도 **Remove Server**로 지웁니다.

✅ **태스크 완료**: 스냅샷으로 새 인스턴스를 만들어 데이터를 확인하고 삭제했습니다.

> [!CONCEPT] SQL Dump와 RDS 스냅샷, 언제 무엇을 쓸까?
>
> | 구분 | SQL Dump (`pg_dump`) | RDS 스냅샷 |
> |---|---|---|
> | 단위 | 데이터베이스·스키마·테이블 | 인스턴스 전체(모든 DB) |
> | 세밀한 복원 | 테이블 하나만도 가능 | 불가(새 인스턴스로 통째 복원) |
> | 이식성 | 다른 서버·버전·온프레미스·다른 클라우드로 이동 가능 | AWS RDS 안에서만 |
> | 속도 | 데이터가 크면 백업·복원 모두 오래 걸리고 서버 부하 발생 | 빠르고 운영 부하가 적음(증분 저장) |
> | 관리 | 파일 보관·암호화를 직접 관리 | 콘솔에서 관리, 자동 백업·PITR과 연계 |
>
> 실무에서는 **스냅샷·자동 백업으로 인스턴스 장애에 대비**하고, **pg_dump로 이관·부분 복원·장기 보관**을 보완하는 식으로 함께 씁니다.

> [!TROUBLESHOOTING]
>
> | 증상 | 원인 | 확인·해결 |
> |---|---|---|
> | `pg_dump: error: aborting because of server version mismatch` | PC의 pg_dump가 서버보다 낮은 버전 | **Preferences → Paths → Binary paths**에 PostgreSQL 17 `bin` 지정 |
> | `Please configure the PostgreSQL Binary Path` | pgAdmin이 pg_dump 위치를 모름 | 위와 같음 |
> | 복원 시 `role "rdsadmin" does not exist` 등 | 소유자·권한 정보 포함 | Backup·Restore 모두 **Do not save → Owner**, **Privileges** 켜기 |
> | 복원된 인스턴스에 연결 시간 초과 | 기본 보안 그룹이 붙음, 퍼블릭 액세스 아니요 | 인스턴스 **수정**에서 보안 그룹 `cd-pg-sg-1234`, 퍼블릭 액세스 예 |
> | **스냅샷 복원** 메뉴가 비활성 | 스냅샷이 아직 생성 중 | **사용 가능**이 될 때까지 대기 |

### 제출

| 항목 | 내용 |
|---|---|
| 논리 백업 | `dvdrental_full.backup` 파일 크기와 Processes 성공 화면 |
| 논리 복원 | `dvdrental_restored`의 행 수 비교 결과 |
| 스냅샷 | `cd-pg-1234-snap1`이 **사용 가능**인 화면과, 복원 인스턴스에서 실행한 행 수 결과 |
| 비교 | "테이블 하나를 실수로 지웠을 때" 어떤 방법으로 복원할지와 그 이유 한 문단 |

## 리소스 정리

> [!WARNING]
> 복원 인스턴스와 수동 스냅샷은 남겨 두면 계속 비용이 듭니다. 원본 `cd-pg-1234`는 다음 차시에도 사용하므로 삭제하지 않고 중지합니다.

### 태스크 1: 복원 인스턴스와 스냅샷 삭제

1. **RDS → 데이터베이스**에 `cd-pg-1234-restored`가 남아 있지 않은지 확인합니다(21번 단계).
2. **스냅샷 → 수동**에서 `cd-pg-1234-snap1`을 선택하고 [[작업]] → **스냅샷 삭제**를 클릭합니다.
3. pgAdmin에서 `dvdrental_restored`, `dvdrental_partial`을 마우스 오른쪽 버튼으로 클릭해 **Delete**합니다(다른 세션이 연결되어 있으면 Query Tool을 닫고 다시 시도).

### 태스크 2: 인스턴스 중지

4. **RDS 콘솔 → 데이터베이스**에서 `cd-pg-1234`를 선택하고 [[작업]] → **일시적으로 중지**를 클릭합니다.
5. 상태가 **중지 중 → 중지됨**으로 바뀌는지 확인합니다.

✅ **리소스 정리 완료**: 복원 인스턴스·스냅샷·복원 DB를 지우고 원본 인스턴스를 중지했습니다.

## 💡 핵심 포인트 정리

💾
**SQL Dump = 논리 백업**
객체 단위로 꺼내고 넣을 수 있어 이관과 부분 복원에 강합니다. pg_dump 버전은 서버 이상이어야 합니다.

📸
**스냅샷 = 인스턴스 통째 보존**
빠르고 간단하지만 새 인스턴스로만 복원되며 AWS 안에서만 쓸 수 있습니다.

🧹
**복원 리소스는 바로 정리**
복원 인스턴스와 수동 스냅샷은 지울 때까지 비용이 쌓입니다.

## 코랩에서 실행할 경우

PC에 pg_dump 17을 설치하기 어렵다면 교안 Drive의 `CD9-2_RDS_PostgreSQL17_환경설정_백업복원.ipynb`로 같은 과정을 진행할 수 있습니다. 노트북은 코랩에 PostgreSQL 클라이언트를 설치해 서버와 같은 버전의 `pg_dump`·`pg_restore`를 쓰고, 백업 파일을 Google Drive에 저장합니다.

| 가이드 태스크 | 코랩 셀 | 실행 위치 |
|---|---|---|
| 준비 | 1~4번: 패키지 설치, 보안 비밀 읽기, 전용 서브넷·보안 그룹(코랩 IP 자동 등록) | 코랩 → AWS API |
| 준비 | 5~8번: 전용 실습 인스턴스 생성 또는 재사용, 클라이언트 설치, dvdrental 적재 | 코랩 → AWS·RDS |
| 태스크 1~2 | 10~11번: Custom·Plain 백업과 별도 DB 복원, 행 수·해시 비교 | 코랩 → RDS |
| 태스크 3~4 | 콘솔에서 가이드대로 진행(스냅샷은 콘솔 실습 권장) | 브라우저 |

> [!WARNING] 권한과 비용
>
> 이 노트북은 `AWS_ACCESS_KEY`, `AWS_SECRET_KEY`, `DB_PASSWORD`를 **코랩 보안 비밀**에서만 읽습니다. 키를 코드에 붙여 넣지 않습니다. 노트북은 별도의 실습 인스턴스(기본 `cd9-postgres17-lab`)를 만들 수 있으므로, 실습 후 그 인스턴스도 중지하거나 삭제했는지 RDS 콘솔에서 확인합니다.
