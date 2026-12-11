---
title: '테이블 생성 및 변경'
week: 6
session: 1
awsServices:
  - Amazon RDS for PostgreSQL
learningObjectives:
  - 연습용으로 테이블을 구조·데이터·제약조건 범위별로 복사할 수 있습니다.
  - 기본키·NOT NULL·UNIQUE·CHECK·FOREIGN KEY·DEFAULT 옵션을 넣어 테이블을 만들 수 있습니다.
  - ALTER TABLE로 열과 제약조건을 추가·변경·삭제할 수 있습니다.
---

> [!TIP]
> 다음 차시부터는 데이터를 넣고 고치고 지우는 실습을 합니다. 원본 `dvdrental` 테이블을 직접 바꾸면 다른 실습 결과가 달라지므로, 먼저 **복사본**을 만드는 방법을 익히고 이어서 다양한 옵션으로 새 테이블을 만들고 구조를 바꿔 봅니다.

> [!DOWNLOAD]
> 사전 준비: RDS 인스턴스 `cd-pg-1234`와 `dvdrental`. 이 차시에서 만드는 테이블은 이름 앞에 `cp_` 또는 `w6_`를 붙여 원본과 구분합니다.

> [!CONCEPT] 왜 복사본에서 연습할까?
>
> 운영 중인 테이블에서 무거운 조회를 돌리면 다른 작업이 느려지고, `UPDATE`·`DELETE`를 실수하면 데이터가 사라집니다. 분석이나 SQL 연습은 **복사본**에서 하는 습관을 들입니다.
>
> | 복사 방법 | 구조 | 데이터 | 기본키·기본값·인덱스 |
> |---|---|---|---|
> | `CREATE TABLE b AS SELECT * FROM a` | ✅ | ✅ | ❌ |
> | `CREATE TABLE b AS SELECT * FROM a WHERE false` | ✅ | ❌ | ❌ |
> | `CREATE TABLE b (LIKE a INCLUDING ALL)` | ✅ | ❌ | ✅ |
> | 위 방법 + `INSERT INTO b SELECT * FROM a` | ✅ | ✅ | ✅ |

> [!ARCHITECTURE] 실습 아키텍처 다이어그램 - SQL 실습 환경
>
> ```
> [내 PC: pgAdmin 4 Query Tool] --TCP 5432--> [RDS PostgreSQL cd-pg-1234] --> dvdrental
> ```

## 실습 시작 전 · 계정과 콘솔 준비

교안 `06-1_table_handling`를 보면서 진행합니다.

1. [AWS Management Console](https://console.aws.amazon.com/)에 로그인하고 리전이 **아시아 태평양(서울) ap-northeast-2**인지 확인합니다.
2. **RDS → 데이터베이스**에서 2-2에서 만든 `cd-pg-1234`의 상태를 확인합니다. **중지됨**이면 [[작업]] → **시작**을 클릭하고 **사용 가능**이 될 때까지 3~5분 기다립니다.
3. pgAdmin 4를 실행하고 `postgresqlLab` → **Databases → dvdrental**을 선택한 뒤 **Tools → Query Tool**을 엽니다.
4. Query Tool 탭 제목이 `dvdrental/postgres@postgresqlLab`인지 확인합니다. 접속이 안 되면 IP가 바뀐 경우가 많으므로 2-2 태스크 2의 28번 단계로 보안 그룹에 **내 IP**를 다시 추가합니다.

> [!NOTE] SQL 실행 방법
>
> Query Tool에서 여러 SQL을 적어 두고 실행할 문장만 드래그해 선택한 뒤 [[F5]]를 누르면 선택한 부분만 실행됩니다. 결과는 아래 **Data Output** 탭에 나옵니다.

## 태스크 1: 테이블 복사하기

### 1.1 구조와 데이터 함께 복사

1. `customer`를 통째로 복사하고 행 수를 비교합니다.

```sql
CREATE TABLE cp_customer AS
SELECT * FROM customer;

SELECT (SELECT count(*) FROM customer)    AS 원본,
       (SELECT count(*) FROM cp_customer) AS 복사본;
```

> [!OUTPUT]
> ```
>  원본 | 복사본
> ------+-------
>   599 |    599
> ```

2. pgAdmin 왼쪽 트리에서 **dvdrental → Schemas → public → Tables**를 마우스 오른쪽 버튼으로 클릭해 **Refresh**한 뒤, `customer`와 `cp_customer`의 **Constraints** 폴더를 펼쳐 비교합니다.

> [!NOTE] 확인 기준
>
> `customer`에는 `customer_pkey`와 외래키가 있지만 `cp_customer`의 **Constraints**는 비어 있습니다. `CREATE TABLE AS`는 열과 데이터만 복사합니다.

### 1.2 구조만 복사

3. 조건이 항상 거짓인 `WHERE false`를 붙이면 빈 테이블이 만들어집니다.

```sql
CREATE TABLE cp_film_empty AS
SELECT * FROM film WHERE false;

SELECT count(*) FROM cp_film_empty;   -- 0
```

### 1.3 제약조건까지 정교하게 복사

4. `LIKE ... INCLUDING ALL`은 기본값, 제약조건(NOT NULL·CHECK·기본키), 인덱스 정의, 주석까지 가져옵니다. 데이터는 따로 `INSERT ... SELECT`로 채웁니다.

```sql
CREATE TABLE cp_payment (LIKE payment INCLUDING ALL);

INSERT INTO cp_payment
SELECT * FROM payment;

SELECT count(*) FROM cp_payment;      -- 14596
```

5. 트리에서 `cp_payment → Constraints`와 **Indexes**를 펼쳐 기본키와 인덱스가 생겼는지 확인합니다.

> [!NOTE] 확인 기준
>
> `cp_payment`에 기본키 제약과 인덱스가 보이면 성공입니다. 단, **외래키(FOREIGN KEY)는 `LIKE`로 복사되지 않습니다.** 다른 테이블과의 관계는 필요할 때 `ALTER TABLE`로 따로 추가합니다.

✅ **태스크 완료**: 세 가지 방식으로 테이블을 복사하고 차이를 확인했습니다.

## 태스크 2: 옵션을 넣어 테이블 만들기

### 2.1 자동 증가·NOT NULL·UNIQUE·DEFAULT

6. 회원 테이블을 만들고 값을 넣어 봅니다.

```sql
CREATE TABLE w6_users (
    user_id    SERIAL PRIMARY KEY,          -- 자동 증가 정수
    username   TEXT NOT NULL,               -- 반드시 값 필요
    email      TEXT UNIQUE,                 -- 중복 불가
    created_at TIMESTAMP DEFAULT now()      -- 생략하면 현재 시각
);

INSERT INTO w6_users (username, email) VALUES ('kim', 'kim@example.com');
INSERT INTO w6_users (username, email) VALUES ('lee', NULL), ('park', NULL);
SELECT * FROM w6_users;
```

> [!NOTE] 확인 기준
>
> `user_id`는 1, 2, 3으로 자동으로 채워지고 `created_at`에는 현재 시각이 들어갑니다. `email`이 NULL인 행이 두 개 들어간 것도 확인합니다. PostgreSQL의 UNIQUE는 **NULL을 여러 개** 허용합니다(SQL Server는 NULL을 하나만 허용).

7. 이미 있는 이메일을 다시 넣어 오류를 확인합니다.

```sql
INSERT INTO w6_users (username, email) VALUES ('choi', 'kim@example.com');
```

> [!OUTPUT]
> ```
> ERROR:  duplicate key value violates unique constraint "w6_users_email_key"
> ```

### 2.2 CHECK와 BOOLEAN

8. 가격은 0보다 커야 한다는 규칙을 테이블에 걸어 둡니다.

```sql
CREATE TABLE w6_products (
    product_id SERIAL PRIMARY KEY,
    name       TEXT NOT NULL,
    price      NUMERIC(10,2) CHECK (price > 0),
    in_stock   BOOLEAN DEFAULT true
);

INSERT INTO w6_products (name, price) VALUES ('DVD 플레이어', 59000);
INSERT INTO w6_products (name, price) VALUES ('불량 상품', -100);   -- 오류
```

> [!OUTPUT]
> ```
> ERROR:  new row for relation "w6_products" violates check constraint "w6_products_price_check"
> ```

### 2.3 FOREIGN KEY와 ON DELETE CASCADE

9. 주문 테이블이 회원 테이블을 참조하게 만듭니다.

```sql
CREATE TABLE w6_orders (
    order_id   SERIAL PRIMARY KEY,
    user_id    INTEGER REFERENCES w6_users(user_id) ON DELETE CASCADE,
    order_date DATE DEFAULT CURRENT_DATE,
    total      NUMERIC(10,2)
);

INSERT INTO w6_orders (user_id, total) VALUES (1, 30000), (1, 12000), (2, 5000);
INSERT INTO w6_orders (user_id, total) VALUES (99, 1000);   -- 오류: 없는 회원
```

10. 회원 1을 지우면 그 회원의 주문도 함께 지워지는지 확인합니다.

```sql
DELETE FROM w6_users WHERE user_id = 1;
SELECT * FROM w6_orders;
```

> [!NOTE] 확인 기준
>
> `user_id = 99` 삽입은 `violates foreign key constraint` 오류로 거부되고, 회원 1 삭제 후 `w6_orders`에는 `user_id = 2`의 주문 한 건만 남습니다.

> [!CONCEPT] ON DELETE 옵션은 무엇을 고를까?
>
> | 옵션 | 부모 행 삭제 시 자식 행 |
> |---|---|
> | `NO ACTION`(기본), `RESTRICT` | 자식이 있으면 삭제 거부 |
> | `CASCADE` | 자식도 함께 삭제 |
> | `SET NULL` | 자식의 외래키를 NULL로 |
> | `SET DEFAULT` | 자식의 외래키를 기본값으로 |
>
> 주문·결제처럼 기록이 남아야 하는 데이터에 `CASCADE`를 걸면 회원 한 명을 지울 때 매출 기록까지 사라집니다. 업무 규칙을 보고 고릅니다.

### 2.4 배열·JSONB·IDENTITY

11. PostgreSQL은 배열과 JSON도 열 타입으로 쓸 수 있습니다.

```sql
CREATE TABLE w6_tags (
    tag_id   SERIAL PRIMARY KEY,
    tag_name TEXT NOT NULL,
    synonyms TEXT[] DEFAULT ARRAY[]::TEXT[]
);
INSERT INTO w6_tags (tag_name) VALUES ('database');
INSERT INTO w6_tags (tag_name, synonyms) VALUES ('postgresql', ARRAY['pg','psql','postgres']);

CREATE TABLE w6_logs (
    id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,   -- SQL 표준 자동 증가
    message    TEXT NOT NULL,
    metadata   JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO w6_logs (message) VALUES ('System started');
INSERT INTO w6_logs (message, metadata) VALUES ('User login', '{"user_id": 101, "ip": "192.168.0.1"}');

SELECT tag_name, synonyms, array_length(synonyms, 1) AS 개수 FROM w6_tags;
SELECT message, metadata->>'ip' AS ip FROM w6_logs;
```

> [!NOTE] 확인 기준
>
> `database`의 `synonyms`는 `{}`이고 개수는 NULL, `postgresql`은 개수 3입니다. `metadata->>'ip'`는 두 번째 행에서만 `192.168.0.1`을 돌려줍니다.

✅ **태스크 완료**: 제약조건과 다양한 타입을 넣어 테이블을 만들고, 규칙을 어기는 데이터가 거부되는 것을 확인했습니다.

## 태스크 3: ALTER TABLE로 구조 바꾸기

12. 아래 SQL을 한 줄씩 실행하며 매번 트리에서 `w6_users`를 **Refresh**해 변화를 확인합니다.

```sql
-- ① 열 추가 / 삭제
ALTER TABLE w6_users ADD COLUMN phone TEXT;
ALTER TABLE w6_users DROP COLUMN phone;

-- ② 이름 바꾸기
ALTER TABLE w6_users RENAME COLUMN email TO email_address;

-- ③ 제약조건 삭제 / 이름 붙여 추가
ALTER TABLE w6_users DROP CONSTRAINT w6_users_email_key;
ALTER TABLE w6_users ADD CONSTRAINT uq_w6_users_email UNIQUE (email_address);

-- ④ 자료형 변경 (TIMESTAMP → DATE: 시각 정보가 잘림)
ALTER TABLE w6_users ALTER COLUMN created_at TYPE DATE;

-- ⑤ 기존 테이블에 외래키 추가
ALTER TABLE cp_payment
  ADD CONSTRAINT fk_cp_payment_customer
  FOREIGN KEY (customer_id) REFERENCES cp_customer(customer_id);
```

13. ⑤는 오류가 납니다. 메시지를 읽고 원인을 해결합니다.

> [!OUTPUT]
> ```
> ERROR:  there is no unique constraint matching given keys for referenced table "cp_customer"
> ```

```sql
ALTER TABLE cp_customer ADD PRIMARY KEY (customer_id);

ALTER TABLE cp_payment
  ADD CONSTRAINT fk_cp_payment_customer
  FOREIGN KEY (customer_id) REFERENCES cp_customer(customer_id);
```

> [!NOTE] 확인 기준
>
> 외래키는 **기본키나 UNIQUE가 걸린 열**만 참조할 수 있습니다. 1.1에서 `CREATE TABLE AS`로 만든 `cp_customer`에는 기본키가 없었기 때문입니다.

14. NOT NULL 추가와 계산 열(generated column)을 만듭니다.

```sql
-- NULL이 있는 열에는 NOT NULL을 걸 수 없음 → 먼저 값 채우기
UPDATE w6_users SET email_address = username || '@example.com' WHERE email_address IS NULL;
ALTER TABLE w6_users ALTER COLUMN email_address SET NOT NULL;

-- 세금 포함 금액을 자동 계산해 저장하는 열
ALTER TABLE w6_orders
  ADD COLUMN total_with_tax NUMERIC GENERATED ALWAYS AS (total * 1.1) STORED;
SELECT order_id, total, total_with_tax FROM w6_orders;
```

> [!NOTE] 확인 기준
>
> `total`이 5000인 주문의 `total_with_tax`가 `5500.000`으로 나오면 성공입니다. 계산 열에는 값을 직접 넣을 수 없습니다.

✅ **태스크 완료**: 열·제약조건·자료형을 바꾸고 외래키 오류를 원인에 맞게 해결했습니다.

> [!TROUBLESHOOTING]
>
> | 증상 | 원인 | 확인·해결 |
> |---|---|---|
> | `relation "cp_customer" already exists` | 같은 이름 테이블이 이미 있음 | `DROP TABLE IF EXISTS cp_customer;` 후 다시 실행 |
> | `column "email_address" of relation ... contains null values` | NULL이 남은 열에 NOT NULL 지정 | `UPDATE`로 NULL을 채운 뒤 다시 실행 |
> | `constraint "w6_users_email_key" ... does not exist` | 제약조건 이름이 다름 | 트리의 **Constraints**에서 실제 이름 확인 |
> | `cannot cast type ... to ...` | 자동 변환이 안 되는 자료형 변경 | `ALTER COLUMN 열 TYPE 새타입 USING 열::새타입` |

### 제출

| 항목 | 내용 |
|---|---|
| 테이블 복사 | `cp_payment`의 Constraints·Indexes 폴더를 펼친 pgAdmin 화면 |
| 제약 위반 | 2.1~2.3에서 본 UNIQUE·CHECK·FOREIGN KEY 오류 메시지 3개 |
| ALTER | 태스크 3 이후 `w6_users`의 열 목록(`\d`와 같은 정보: 트리의 **Columns**) |

## 리소스 정리

> [!WARNING]
> 실습이 끝나면 **반드시** RDS 인스턴스를 중지합니다. 다음 주차에도 사용하므로 삭제하지 않습니다.

### 태스크 1: 실습 객체 삭제

1. 아래 SQL을 실행합니다.

```sql
DROP TABLE IF EXISTS w6_orders, w6_users, w6_products, w6_tags, w6_logs, cp_film_empty;
-- cp_customer, cp_payment는 6-2 CRUD 실습에서 다시 사용합니다
```

### 태스크 2: 인스턴스 중지

2. **RDS 콘솔 → 데이터베이스**에서 `cd-pg-1234`를 선택하고 [[작업]] → **일시적으로 중지**를 클릭합니다.
3. 상태가 **중지 중 → 중지됨**으로 바뀌는지 확인합니다.

✅ **리소스 정리 완료**: w6_ 실습 테이블을 지우고 인스턴스를 중지했습니다.

## 💡 핵심 포인트 정리

📋
**연습은 복사본에서**
`CREATE TABLE AS`는 데이터까지, `LIKE ... INCLUDING ALL`은 제약까지 복사합니다(외래키 제외).

🛡️
**규칙은 테이블에 건다**
NOT NULL·UNIQUE·CHECK·FOREIGN KEY가 잘못된 데이터를 DB 단계에서 막아 줍니다.

🔧
**ALTER TABLE**
열·제약·자료형을 나중에 바꿀 수 있지만, 기존 데이터가 새 규칙을 만족해야 합니다.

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
| 태스크 1 | 셀 2: 복사 SQL을 `conn.cursor().execute()`로 실행 후 `q()`로 행 수 비교 | 코랩 → RDS |
| 태스크 2 | 셀 3: 테이블 생성, 오류 문장은 `try/except psycopg2.Error`로 메시지 출력 | 코랩 → RDS |
| 태스크 3 | 셀 4: ALTER 실행 후 `information_schema.columns`로 열 확인 | 코랩 → RDS |
| 정리 | 셀 5: `DROP TABLE` | 코랩 → RDS |

> [!WARNING] 권한과 비용
>
> DB 암호는 코드에 쓰지 말고 **보안 비밀**에서 불러옵니다. 5432 포트를 `0.0.0.0/0`으로 열어 둔 채 두면 누구나 접속을 시도할 수 있으므로, 실습이 끝나면 인바운드 규칙을 **내 IP**로 되돌리고 인스턴스를 중지합니다.
