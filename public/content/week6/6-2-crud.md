---
title: '데이터 조작(CRUD)'
week: 6
session: 2
awsServices:
  - Amazon RDS for PostgreSQL
learningObjectives:
  - CRUD의 의미와 각 연산에 대응하는 SQL 문을 설명할 수 있습니다.
  - INSERT·UPDATE·DELETE로 복사본 테이블의 데이터를 안전하게 변경할 수 있습니다.
  - DELETE와 TRUNCATE의 차이, 특히 자동 증가 값 초기화 차이를 설명할 수 있습니다.
---

> [!TIP]
> 데이터를 넣고(Create) 읽고(Read) 고치고(Update) 지우는(Delete) 네 가지 연산이 모든 애플리케이션의 기본입니다. 이 차시는 6-1에서 만든 `cp_customer`, `cp_payment` 복사본에서만 실습합니다. **WHERE 없는 UPDATE·DELETE**가 얼마나 위험한지도 직접 확인합니다.

> [!DOWNLOAD]
> 사전 준비: 6-1에서 만든 `cp_customer`, `cp_payment`. 없으면 아래 SQL로 다시 만듭니다.
>
> ```sql
> CREATE TABLE cp_customer (LIKE customer INCLUDING ALL);
> INSERT INTO cp_customer SELECT * FROM customer;
> CREATE TABLE cp_payment (LIKE payment INCLUDING ALL);
> INSERT INTO cp_payment SELECT * FROM payment;
> ```

> [!CONCEPT] CRUD와 SQL
>
> | 연산 | 의미 | SQL |
> |---|---|---|
> | **C**reate | 데이터 삽입 | `INSERT INTO ... VALUES` |
> | **R**ead | 데이터 조회 | `SELECT ... FROM ... WHERE` |
> | **U**pdate | 기존 데이터 수정 | `UPDATE ... SET ... WHERE` |
> | **D**elete | 데이터 삭제 | `DELETE FROM ... WHERE` |

> [!ARCHITECTURE] 실습 아키텍처 다이어그램 - SQL 실습 환경
>
> ```
> [내 PC: pgAdmin 4 Query Tool] --TCP 5432--> [RDS PostgreSQL cd-pg-1234] --> dvdrental
> ```

## 실습 시작 전 · 계정과 콘솔 준비

교안 `06-2_CRUD`를 보면서 진행합니다.

1. [AWS Management Console](https://console.aws.amazon.com/)에 로그인하고 리전이 **아시아 태평양(서울) ap-northeast-2**인지 확인합니다.
2. **RDS → 데이터베이스**에서 2-2에서 만든 `cd-pg-1234`의 상태를 확인합니다. **중지됨**이면 [[작업]] → **시작**을 클릭하고 **사용 가능**이 될 때까지 3~5분 기다립니다.
3. pgAdmin 4를 실행하고 `postgresqlLab` → **Databases → dvdrental**을 선택한 뒤 **Tools → Query Tool**을 엽니다.
4. Query Tool 탭 제목이 `dvdrental/postgres@postgresqlLab`인지 확인합니다. 접속이 안 되면 IP가 바뀐 경우가 많으므로 2-2 태스크 2의 28번 단계로 보안 그룹에 **내 IP**를 다시 추가합니다.

> [!NOTE] SQL 실행 방법
>
> Query Tool에서 여러 SQL을 적어 두고 실행할 문장만 드래그해 선택한 뒤 [[F5]]를 누르면 선택한 부분만 실행됩니다. 결과는 아래 **Data Output** 탭에 나옵니다.

## 태스크 1: INSERT로 데이터 넣기

### 1.1 열을 지정해 넣기

1. `cp_customer`의 열 구성을 먼저 봅니다. `active`는 정수(1/0), `activebool`은 불리언입니다. dvdrental에서는 `activebool`이 모두 `true`이므로 활성 여부는 `active`로 판단합니다.

```sql
SELECT customer_id, store_id, first_name, last_name, email, address_id, activebool, active
FROM cp_customer
ORDER BY customer_id DESC
LIMIT 3;
```

2. 새 고객 한 명과 여러 명을 넣습니다. 6-1에서 `LIKE ... INCLUDING ALL`로 만들었다면 `customer_id`는 원본과 **같은 시퀀스**를 기본값으로 공유하므로 자동으로 채워집니다. 여기서는 번호를 직접 지정합니다.

```sql
INSERT INTO cp_customer (customer_id, store_id, first_name, last_name, email, address_id, active)
VALUES (1001, 1, 'John', 'Doe', 'john.doe@example.com', 5, 1);

INSERT INTO cp_customer (customer_id, store_id, first_name, last_name, email, address_id, active)
VALUES (1002, 1, 'Jane',  'Smith', 'jane.smith@example.com',  6, 1),
       (1003, 2, 'Alice', 'Brown', 'alice.brown@example.com', 7, 0);

SELECT customer_id, first_name, active, create_date FROM cp_customer WHERE customer_id > 1000;
```

> [!NOTE] 확인 기준
>
> 세 행이 보이고, 지정하지 않은 `create_date`·`activebool`·`last_update`에는 기본값이 들어가 있습니다. 6-1에서 `CREATE TABLE AS`로 만든 복사본이라면 기본값이 없어 NULL로 나옵니다. 이 차이가 바로 복사 방법의 차이입니다.

### 1.2 자동 증가 열과 INSERT

3. `SERIAL`과 `GENERATED ALWAYS AS IDENTITY`의 차이를 확인합니다.

```sql
CREATE TABLE w6_serial   (id SERIAL PRIMARY KEY, name TEXT);
CREATE TABLE w6_identity (id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name TEXT);

INSERT INTO w6_serial (name) VALUES ('alice');            -- id 자동
INSERT INTO w6_serial (id, name) VALUES (10, 'bob');      -- 직접 지정도 허용
INSERT INTO w6_identity (name) VALUES ('alice');          -- id 자동
INSERT INTO w6_identity (id, name) VALUES (10, 'bob');    -- 오류
```

> [!OUTPUT]
> ```
> ERROR:  cannot insert a non-DEFAULT value into column "id"
> DETAIL:  Column "id" is an identity column defined as GENERATED ALWAYS.
> ```

> [!CONCEPT] 직접 지정이 허용되면 무엇이 문제일까?
>
> `w6_serial`에 `id = 10`을 직접 넣어도 시퀀스는 여전히 2부터 증가합니다. 나중에 자동 번호가 10에 도달하면 **기본키 중복 오류**가 납니다. `GENERATED ALWAYS`는 이런 충돌을 막기 위해 직접 지정을 거부합니다.

✅ **태스크 완료**: 단일·다중 INSERT와 자동 증가 열의 동작을 확인했습니다.

## 태스크 2: UPDATE로 수정하기

4. 수정 전에 **같은 WHERE로 SELECT**해 바뀔 행을 먼저 확인하는 습관을 들입니다.

```sql
-- 확인
SELECT customer_id, email, active FROM cp_customer WHERE customer_id = 1001;
-- 수정 (여러 열은 쉼표로)
UPDATE cp_customer
SET email = 'new.email@example.com', active = 0
WHERE customer_id = 1001;
```

5. 조건에 맞는 여러 행을 한 번에 바꿉니다.

```sql
SELECT count(*) FROM cp_customer WHERE active = 0;    -- 바뀔 행 수
UPDATE cp_customer SET active = 1 WHERE active = 0;
```

> [!NOTE] 확인 기준
>
> pgAdmin 하단 **Messages** 탭에 `UPDATE 17`처럼 바뀐 행 수가 나옵니다. 앞의 `count(*)` 값과 같아야 합니다(원본 비활성 15명 + 1.1에서 넣은 1003 + 1001 = 17).

6. 다른 테이블 값을 이용해 수정할 수도 있습니다. 매장 2 고객의 결제 금액을 10% 올립니다.

```sql
UPDATE cp_payment p
SET amount = amount * 1.1
FROM cp_customer c
WHERE p.customer_id = c.customer_id
  AND c.store_id = 2;
```

✅ **태스크 완료**: 조건부 UPDATE와 다른 테이블을 참조한 UPDATE를 실행했습니다.

## 태스크 3: DELETE와 TRUNCATE

### 3.1 DELETE

7. 특정 고객과, 서브쿼리 결과에 해당하는 결제를 지웁니다.

```sql
DELETE FROM cp_customer WHERE customer_id = 1003;

-- 비활성(active = 0) 고객의 결제 삭제
SELECT count(*) FROM cp_payment
WHERE customer_id IN (SELECT customer_id FROM customer WHERE active = 0);

DELETE FROM cp_payment
WHERE customer_id IN (SELECT customer_id FROM customer WHERE active = 0);
```

> [!WARNING] WHERE 없는 DELETE
>
> Query Tool에서 여러 줄 중 일부만 드래그해 [[F5]]로 실행할 때 `WHERE` 줄을 빼고 선택하면 **테이블 전체가 삭제**됩니다. 실행 전 선택 영역을 다시 보고, `DELETE` 대신 `SELECT *`로 바꿔 대상 행을 먼저 확인합니다. 원본 `customer`에서 `DELETE FROM customer WHERE customer_id = 10;`을 실행하면 `rental`·`payment`가 참조하고 있어 외래키 오류가 납니다. 복사본에는 외래키가 없어 그대로 지워지므로 더 조심해야 합니다.

### 3.2 DELETE와 TRUNCATE의 자동 증가 값 비교

8. 아래 SQL을 위에서부터 차례로 실행하며 각 `SELECT`의 `id`를 기록합니다.

```sql
DROP TABLE IF EXISTS w6_seq;
CREATE TABLE w6_seq (id SERIAL PRIMARY KEY, name TEXT);
INSERT INTO w6_seq (name) VALUES ('Alice'), ('Bob'), ('Charlie');   -- id 1~3

DELETE FROM w6_seq;
INSERT INTO w6_seq (name) VALUES ('David');
SELECT * FROM w6_seq;            -- ①

TRUNCATE TABLE w6_seq;
INSERT INTO w6_seq (name) VALUES ('Eve');
SELECT * FROM w6_seq;            -- ②

TRUNCATE TABLE w6_seq RESTART IDENTITY;
INSERT INTO w6_seq (name) VALUES ('Frank');
SELECT * FROM w6_seq;            -- ③
```

> [!OUTPUT]
> ```
> ① David id = 4   (DELETE는 시퀀스를 그대로 둠)
> ② Eve   id = 5   (TRUNCATE도 기본은 시퀀스를 그대로 둠)
> ③ Frank id = 1   (RESTART IDENTITY로 시퀀스 초기화)
> ```

### 3.3 TRUNCATE도 되돌릴 수 있다

9. PostgreSQL에서는 TRUNCATE도 트랜잭션 안에서 취소할 수 있습니다.

```sql
BEGIN;
TRUNCATE TABLE cp_payment;
SELECT count(*) FROM cp_payment;   -- 0
ROLLBACK;
SELECT count(*) FROM cp_payment;   -- 원래 행 수로 복구
```

> [!CONCEPT] DELETE와 TRUNCATE, 언제 무엇을 쓸까?
>
> | 구분 | DELETE | TRUNCATE |
> |---|---|---|
> | 대상 | WHERE로 일부 또는 전체 | 테이블 전체만 |
> | 동작 방식 | 행을 하나씩 삭제 표시(나중에 VACUUM이 공간 회수) | 데이터 파일을 통째로 비움 |
> | 속도 | 행이 많을수록 느림 | 매우 빠름 |
> | 자동 증가 값 | 유지 | 기본 유지, `RESTART IDENTITY`로 초기화 |
> | 트랜잭션 ROLLBACK | 가능 | PostgreSQL에서는 가능(일부 DBMS는 불가) |
> | 행 단위 트리거 | 실행됨 | 실행되지 않음 |
>
> 교안의 "로그를 남기지 않는다"는 표현은 행마다 기록을 남기지 않는다는 뜻입니다. PostgreSQL은 TRUNCATE 자체를 WAL(변경 로그)에 기록하므로 복구와 ROLLBACK이 가능합니다.

✅ **태스크 완료**: DELETE와 TRUNCATE의 차이를 시퀀스와 ROLLBACK으로 확인했습니다.

> [!TROUBLESHOOTING]
>
> | 증상 | 원인 | 확인·해결 |
> |---|---|---|
> | `duplicate key value violates unique constraint "cp_customer_pkey"` | 같은 `customer_id`를 다시 넣음 | 1.1을 두 번 실행했는지 확인, 다른 번호 사용 |
> | `update or delete on table "customer" violates foreign key constraint` | 원본 테이블에서 실습 | 반드시 `cp_` 복사본에서 실행 |
> | `UPDATE 0` | WHERE 조건에 맞는 행 없음 | 같은 조건으로 SELECT해 확인 |
> | `cannot truncate a table referenced in a foreign key constraint` | 다른 테이블이 참조 중 | 참조 테이블과 함께 TRUNCATE하거나 `CASCADE`(주의) |

### 제출

| 항목 | 내용 |
|---|---|
| INSERT | `cp_customer`에서 `customer_id > 1000`인 행 조회 결과 |
| UPDATE·DELETE | 각 문장 실행 후 **Messages**의 행 수(`UPDATE n`, `DELETE n`) |
| TRUNCATE | 3.2의 ①②③ `id` 값과 그 이유 한 줄씩 |

## 리소스 정리

> [!WARNING]
> 실습이 끝나면 **반드시** RDS 인스턴스를 중지합니다. 다음 주차에도 사용하므로 삭제하지 않습니다.

### 태스크 1: 실습 객체 삭제

1. 아래 SQL을 실행합니다.

```sql
DROP TABLE IF EXISTS w6_serial, w6_identity, w6_seq, cp_customer, cp_payment;
```

### 태스크 2: 인스턴스 중지

2. **RDS 콘솔 → 데이터베이스**에서 `cd-pg-1234`를 선택하고 [[작업]] → **일시적으로 중지**를 클릭합니다.
3. 상태가 **중지 중 → 중지됨**으로 바뀌는지 확인합니다.

✅ **리소스 정리 완료**: CRUD 실습 테이블을 지우고 인스턴스를 중지했습니다.

## 💡 핵심 포인트 정리

✍️
**CRUD = INSERT·SELECT·UPDATE·DELETE**
모든 애플리케이션 데이터 처리의 기본 네 가지 연산입니다.

🔍
**수정·삭제 전에 SELECT**
같은 WHERE로 먼저 조회해 대상 행과 행 수를 확인합니다.

🧹
**TRUNCATE는 전체를 빠르게**
시퀀스는 `RESTART IDENTITY`로만 초기화되고, PostgreSQL에서는 ROLLBACK도 됩니다.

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
| 태스크 1 | 셀 2: INSERT 실행 후 `q()`로 확인, 오류는 `try/except` | 코랩 → RDS |
| 태스크 2 | 셀 3: UPDATE 실행, `cursor.rowcount`로 바뀐 행 수 출력 | 코랩 → RDS |
| 태스크 3 | 셀 4: 3.2 시퀀스 비교. 3.3은 `conn.autocommit = False`로 바꾼 뒤 `conn.rollback()` | 코랩 → RDS |
| 정리 | 셀 5: `DROP TABLE` | 코랩 → RDS |

> [!WARNING] 권한과 비용
>
> DB 암호는 코드에 쓰지 말고 **보안 비밀**에서 불러옵니다. 5432 포트를 `0.0.0.0/0`으로 열어 둔 채 두면 누구나 접속을 시도할 수 있으므로, 실습이 끝나면 인바운드 규칙을 **내 IP**로 되돌리고 인스턴스를 중지합니다.
