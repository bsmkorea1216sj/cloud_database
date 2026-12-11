---
title: 'INFORMATION_SCHEMA와 pg_catalog'
week: 6
session: 3
awsServices:
  - Amazon RDS for PostgreSQL
learningObjectives:
  - 메타데이터와 INFORMATION_SCHEMA의 역할을 설명할 수 있습니다.
  - INFORMATION_SCHEMA로 dvdrental의 테이블·열·제약조건을 조회할 수 있습니다.
  - pg_catalog로 행 수 추정치·인덱스·사용자·실행 중인 쿼리를 확인할 수 있습니다.
---

> [!TIP]
> 처음 보는 데이터베이스를 받으면 "테이블이 몇 개고, 각 테이블에 어떤 열과 키가 있는가"부터 알아야 합니다. 이런 **데이터에 대한 데이터(메타데이터)**는 DBMS가 시스템 스키마에 저장해 두므로 SQL로 조회할 수 있습니다. 이 차시에서는 표준인 `information_schema`와 PostgreSQL 전용 `pg_catalog`로 dvdrental을 탐색합니다.

> [!DOWNLOAD]
> 사전 준비: RDS 인스턴스 `cd-pg-1234`와 `dvdrental`. 조회만 하므로 데이터가 바뀌지 않습니다.

> [!CONCEPT] INFORMATION_SCHEMA와 pg_catalog
>
> | 구분 | `information_schema` | `pg_catalog` |
> |---|---|---|
> | 기준 | SQL 표준 | PostgreSQL 전용 |
> | 이식성 | 높음(MySQL, SQL Server에도 같은 이름의 뷰가 있음) | PostgreSQL에서만 |
> | 정보량 | 테이블·열·제약·권한 등 표준 항목 | 인덱스 정의, 행 수 추정치, 세션, 통계 등 내부 정보까지 |
> | 대표 객체 | `schemata`, `tables`, `columns`, `table_constraints`, `key_column_usage` | `pg_class`, `pg_tables`, `pg_attribute`, `pg_indexes`, `pg_roles`, `pg_stat_activity` |

> [!ARCHITECTURE] 실습 아키텍처 다이어그램 - SQL 실습 환경
>
> ```
> [내 PC: pgAdmin 4 Query Tool] --TCP 5432--> [RDS PostgreSQL cd-pg-1234] --> dvdrental
> ```

## 실습 시작 전 · 계정과 콘솔 준비

교안 `06-3_PostgreSQL_INFORMATION_SCHEMA_pg`를 보면서 진행합니다.

1. [AWS Management Console](https://console.aws.amazon.com/)에 로그인하고 리전이 **아시아 태평양(서울) ap-northeast-2**인지 확인합니다.
2. **RDS → 데이터베이스**에서 2-2에서 만든 `cd-pg-1234`의 상태를 확인합니다. **중지됨**이면 [[작업]] → **시작**을 클릭하고 **사용 가능**이 될 때까지 3~5분 기다립니다.
3. pgAdmin 4를 실행하고 `postgresqlLab` → **Databases → dvdrental**을 선택한 뒤 **Tools → Query Tool**을 엽니다.
4. Query Tool 탭 제목이 `dvdrental/postgres@postgresqlLab`인지 확인합니다. 접속이 안 되면 IP가 바뀐 경우가 많으므로 2-2 태스크 2의 28번 단계로 보안 그룹에 **내 IP**를 다시 추가합니다.

> [!NOTE] SQL 실행 방법
>
> Query Tool에서 여러 SQL을 적어 두고 실행할 문장만 드래그해 선택한 뒤 [[F5]]를 누르면 선택한 부분만 실행됩니다. 결과는 아래 **Data Output** 탭에 나옵니다.

## 태스크 1: INFORMATION_SCHEMA로 구조 탐색

### 1.1 스키마와 테이블 목록

1. 데이터베이스의 스키마 목록을 봅니다.

```sql
SELECT catalog_name, schema_name, schema_owner
FROM information_schema.schemata
ORDER BY schema_name;
```

> [!NOTE] 확인 기준
>
> `catalog_name`은 모두 `dvdrental`이고, `public`, `information_schema`, `pg_catalog` 등이 보입니다. 실습 테이블은 `public` 스키마에 있습니다.

2. `public` 스키마의 테이블과 뷰를 종류별로 셉니다.

```sql
SELECT table_type, count(*)
FROM information_schema.tables
WHERE table_schema = 'public'
GROUP BY table_type;

SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
ORDER BY table_name;
```

> [!NOTE] 확인 기준
>
> `BASE TABLE`은 15개(actor, address, category, city, country, customer, film, film_actor, film_category, inventory, language, payment, rental, staff, store)입니다. `VIEW` 수는 dvdrental 기본 뷰(`actor_info`, `film_list` 등)에 5-3 차시에서 지우지 않은 뷰가 있으면 더 늘어납니다.

### 1.2 열 정보

3. `customer`의 열 이름·자료형·NULL 허용 여부를 봅니다.

```sql
SELECT ordinal_position, column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'customer'
ORDER BY ordinal_position;
```

> [!NOTE] 확인 기준
>
> 10개 열이 나오고, `customer_id`의 `column_default`는 `nextval('customer_customer_id_seq'::regclass)`입니다. 이것이 자동 증가 열의 정체(시퀀스 + 기본값)입니다.

4. 응용: `last_update` 열을 가진 테이블을 모두 찾습니다.

```sql
SELECT table_name
FROM information_schema.columns
WHERE table_schema = 'public' AND column_name = 'last_update'
ORDER BY table_name;
```

### 1.3 제약조건

5. `payment`에 걸린 제약조건과 어느 열에 걸렸는지 봅니다.

```sql
SELECT tc.constraint_name, tc.constraint_type, kcu.column_name
FROM information_schema.table_constraints tc
LEFT JOIN information_schema.key_column_usage kcu
       ON tc.constraint_name = kcu.constraint_name
      AND tc.table_schema   = kcu.table_schema
      AND tc.table_name     = kcu.table_name
WHERE tc.table_schema = 'public' AND tc.table_name = 'payment'
  AND tc.constraint_type IN ('PRIMARY KEY', 'FOREIGN KEY', 'UNIQUE')
ORDER BY tc.constraint_type, kcu.column_name;
```

> [!NOTE] 확인 기준
>
> `PRIMARY KEY` 1개(`payment_id`)와 `customer_id`, `rental_id`, `staff_id`에 걸린 `FOREIGN KEY` 3개가 보입니다. `constraint_type`이 `CHECK`인 행은 NOT NULL 제약이 표준 뷰에서 CHECK로 표시된 것이라 여기서는 걸러 냈습니다.

6. 교안의 "열 + 제약조건 한 번에 보기" 쿼리를 `rental`에 적용합니다.

```sql
SELECT c.column_name, c.data_type, c.is_nullable, c.character_maximum_length,
       tc.constraint_type, kcu.constraint_name
FROM information_schema.columns c
LEFT JOIN information_schema.key_column_usage kcu
       ON c.table_name = kcu.table_name
      AND c.column_name = kcu.column_name
      AND c.table_schema = kcu.table_schema
LEFT JOIN information_schema.table_constraints tc
       ON kcu.constraint_name = tc.constraint_name
      AND kcu.table_schema = tc.table_schema
      AND kcu.table_name = tc.table_name
WHERE c.table_schema = 'public'
  AND c.table_name = 'rental'
ORDER BY c.ordinal_position;
```

> [!CONCEPT] 유일성 규칙인데 왜 키로 안 보일까?
>
> 한 열이 여러 제약에 속하면 그 수만큼 행이 생깁니다. `rental`에는 (`rental_date`, `inventory_id`, `customer_id`) 세 열을 묶은 UNIQUE 인덱스가 있지만, 이것은 **제약이 아닌 인덱스**로 만들어져 `table_constraints`에 나오지 않습니다. 결과에서 `rental_date`의 `constraint_type`이 비어 있는 이유입니다. 인덱스는 다음 태스크의 `pg_indexes`로 확인합니다.

✅ **태스크 완료**: 표준 메타데이터 뷰로 테이블·열·키를 조회했습니다.

## 태스크 2: pg_catalog로 더 깊이 보기

### 2.1 pg_class: 객체 목록과 행 수 추정치

7. 객체 종류(`relkind`)별 개수를 셉니다. `r` 테이블, `i` 인덱스, `S` 시퀀스, `v` 뷰입니다.

```sql
SELECT c.relkind, count(*)
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
GROUP BY c.relkind
ORDER BY c.relkind;
```

8. 테이블별 **추정** 행 수를 정확한 수와 비교합니다.

```sql
SELECT c.relname AS table_name,
       c.reltuples::bigint AS estimated_rows
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE c.relkind = 'r' AND n.nspname = 'public'
ORDER BY estimated_rows DESC;

SELECT count(*) FROM rental;   -- 정확한 값 16044
```

> [!NOTE] 확인 기준
>
> `reltuples`는 `ANALYZE`나 자동 VACUUM이 마지막으로 계산한 **추정치**라 정확한 행 수와 조금 다르거나, 한 번도 분석하지 않은 테이블은 `-1`(또는 0)로 나올 수 있습니다. `ANALYZE rental;` 실행 후 다시 조회하면 16044에 가까워집니다. 큰 테이블에서 `count(*)` 대신 빠르게 규모를 볼 때 씁니다.

9. 객체 이름과 내부 번호(OID)를 서로 바꿔 봅니다.

```sql
SELECT 'customer'::regclass::oid;          -- 이름 → OID
SELECT 16422::regclass;                     -- OID → 이름 (위에서 나온 숫자로 바꿔 실행)
```

### 2.2 pg_attribute와 pg_indexes

10. `pg_attribute`로 열 정보를 봅니다. `attnum > 0`은 사용자 열만, `NOT attisdropped`는 삭제된 열을 빼라는 뜻입니다.

```sql
SELECT attnum, attname, atttypid::regtype AS data_type, attnotnull
FROM pg_attribute
WHERE attrelid = 'customer'::regclass AND attnum > 0 AND NOT attisdropped
ORDER BY attnum;
```

11. 테이블의 인덱스 정의를 봅니다.

```sql
SELECT tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public' AND tablename IN ('payment', 'rental')
ORDER BY tablename, indexname;
```

> [!NOTE] 확인 기준
>
> `rental`에서 `CREATE UNIQUE INDEX idx_unq_rental_rental_date_inventory_id_customer_id ...` 정의가 보이면 6번의 질문이 풀립니다. 인덱스는 10주차에서 자세히 다룹니다.

### 2.3 pg_constraint: 제약 정의를 SQL로 보기

12. `pg_get_constraintdef()`는 제약조건을 만든 SQL 조각을 돌려줍니다.

```sql
SELECT con.conname AS constraint_name,
       con.contype,
       pg_get_constraintdef(con.oid) AS definition
FROM pg_constraint con
JOIN pg_class tbl ON tbl.oid = con.conrelid
WHERE tbl.relname = 'payment'
ORDER BY con.contype;
```

> [!NOTE] 확인 기준
>
> `contype`은 `p`(기본키), `f`(외래키), `c`(CHECK), `u`(UNIQUE)입니다. `f` 행의 정의에 `REFERENCES customer(customer_id) ON UPDATE CASCADE ON DELETE RESTRICT`처럼 참조 대상과 옵션이 보입니다.

### 2.4 pg_roles와 pg_stat_activity

13. 사용자(역할)와 권한을 봅니다.

```sql
SELECT rolname, rolsuper, rolcreatedb, rolcanlogin
FROM pg_roles
WHERE rolname NOT LIKE 'pg\_%'
ORDER BY rolname;
```

> [!CONCEPT] RDS의 postgres는 슈퍼유저일까?
>
> 결과에서 `postgres`의 `rolsuper`는 **false**입니다. RDS는 관리형 서비스라 진짜 슈퍼유저(`rdsadmin`)는 AWS가 보유하고, 마스터 사용자에게는 `rds_superuser` 역할을 줍니다. 그래서 RDS에서는 서버 파일 접근 같은 일부 작업이 막혀 있습니다. 2-1에서 본 "관리형 DB는 OS 접근이 없다"는 특징이 메타데이터로도 드러납니다.

14. 지금 실행 중인 세션과 쿼리를 봅니다.

```sql
SELECT pid, usename, application_name, client_addr, state, left(query, 60) AS query
FROM pg_stat_activity
WHERE datname = 'dvdrental';
```

> [!NOTE] 확인 기준
>
> `application_name`이 `pgAdmin 4 - ...`인 행이 보이고, 그중 `state = 'active'`인 행의 `query`가 방금 실행한 이 SQL입니다. `client_addr`은 내 PC의 공인 IP로, 보안 그룹에 등록한 IP와 같아야 합니다.

✅ **태스크 완료**: pg_catalog로 객체·인덱스·제약·역할·세션 정보를 조회했습니다.

> [!TROUBLESHOOTING]
>
> | 증상 | 원인 | 확인·해결 |
> |---|---|---|
> | 결과가 0행 | 테이블 이름을 대문자로 씀 | 메타데이터의 이름은 소문자로 저장됨: `'customer'` |
> | `relation "..." does not exist` (`::regclass`) | 오타 또는 다른 스키마 | `'public.customer'::regclass`처럼 스키마 포함 |
> | `reltuples`가 -1 | 아직 통계가 없음 | `ANALYZE 테이블명;` 실행 후 다시 조회 |
> | `pg_stat_activity`의 `query`가 `<insufficient privilege>` | 다른 사용자의 세션 | 본인 세션만 내용이 보이는 것이 정상 |

### 제출

| 항목 | 내용 |
|---|---|
| 테이블 목록 | 1.1의 `BASE TABLE` 15개 목록 |
| 제약조건 | `payment`의 기본키·외래키 정의(12번 결과) |
| 데이터 사전 | 테이블 1개를 골라 열 이름·자료형·NULL 여부·키를 정리한 표 |

## 리소스 정리

> [!WARNING]
> 실습이 끝나면 **반드시** RDS 인스턴스를 중지합니다. 다음 주차에도 사용하므로 삭제하지 않습니다.

### 태스크 1: 인스턴스 중지

1. **RDS 콘솔 → 데이터베이스**에서 `cd-pg-1234`를 선택하고 [[작업]] → **일시적으로 중지**를 클릭합니다.
2. 상태가 **중지 중 → 중지됨**으로 바뀌는지 확인합니다.

✅ **리소스 정리 완료**: 인스턴스를 중지했습니다.

## 💡 핵심 포인트 정리

🗂️
**메타데이터도 SQL로 조회**
테이블·열·키 정보는 시스템 스키마에 있고 SELECT로 볼 수 있습니다.

📏
**표준은 information_schema**
다른 DBMS에도 같은 이름의 뷰가 있어 이식성이 좋습니다.

🔬
**자세히는 pg_catalog**
행 수 추정치, 인덱스 정의, 역할, 실행 중인 세션까지 PostgreSQL 내부를 보여 줍니다.

## 코랩에서 실행할 경우

pgAdmin 대신 Google Colab에서 Python으로 같은 SQL을 실행할 수 있습니다. RDS 보안 그룹은 코랩 서버의 IP를 알 수 없으므로, 이 방법을 쓸 때만 임시로 5432 포트 소스를 `0.0.0.0/0`으로 열고 실습 후 바로 **내 IP**로 되돌립니다.

```python
# 셀 1: 연결 준비 (코랩 🔑 보안 비밀에 DB_HOST, DB_PASSWORD 등록)
!pip install -q psycopg2-binary pandas
import psycopg2, pandas as pd
from google.colab import userdata

conn = psycopg2.connect(host=userdata.get('DB_HOST').strip(), port=5432,
                        dbname='dvdrental', user='postgres',
                        password=userdata.get('DB_PASSWORD').strip())
conn.autocommit = True

def q(sql):
    return pd.read_sql(sql, conn)

# 셀 2 이후: q(""" SQL """) 형태로 가이드의 SQL을 그대로 붙여 넣어 실행
q("SELECT count(*) FROM film")
```

| 가이드 태스크 | 코랩 셀 | 실행 위치 |
|---|---|---|
| 태스크 1 | 셀 2: information_schema 쿼리를 `q()`로 실행, DataFrame으로 데이터 사전 만들기 | 코랩 → RDS |
| 태스크 2 | 셀 3: pg_catalog 쿼리 실행, `pg_stat_activity`에서 코랩 세션(`client_addr`) 확인 | 코랩 → RDS |

> [!WARNING] 권한과 비용
>
> DB 암호는 코드에 쓰지 말고 **보안 비밀**에서 불러옵니다. 5432 포트를 `0.0.0.0/0`으로 열어 둔 채 두면 누구나 접속을 시도할 수 있으므로, 실습이 끝나면 인바운드 규칙을 **내 IP**로 되돌리고 인스턴스를 중지합니다.
