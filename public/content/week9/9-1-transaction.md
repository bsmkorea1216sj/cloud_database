---
title: '트랜잭션과 내장·동적 SQL'
week: 9
session: 1
awsServices:
  - Amazon RDS for PostgreSQL
learningObjectives:
  - 트랜잭션의 ACID 원칙과 자동 커밋·명시적 트랜잭션·SAVEPOINT를 설명할 수 있습니다.
  - 주문-재고-결제 처리를 하나의 트랜잭션으로 묶고, 오류 시 전체가 롤백되는 것을 확인할 수 있습니다.
  - 두 세션으로 데드락을 재현하고 pg_locks·pg_stat_activity로 잠금 상태를 관찰할 수 있습니다.
  - 내장(파라미터) SQL과 동적 SQL의 차이를 SQL 인젝션과 실행 계획 관점에서 비교할 수 있습니다.
---

> [!TIP]
> 쇼핑몰에서 주문 한 건은 **주문 등록 → 주문 상세 → 재고 차감 → 결제** 네 단계로 처리됩니다. 결제 단계에서 오류가 났는데 재고만 줄어 있다면 큰일입니다. 이 차시에서는 여러 SQL을 하나의 작업 단위인 **트랜잭션**으로 묶어 "모두 성공하거나 모두 취소"되게 만들고, 두 트랜잭션이 서로를 기다리는 **데드락**을 직접 일으켜 봅니다. 마지막으로 애플리케이션에서 SQL을 부르는 두 방식(내장 SQL, 동적 SQL)을 비교합니다.

> [!DOWNLOAD]
> 사전 준비: RDS 인스턴스 `cd-pg-1234`와 `dvdrental`. 이 차시는 실습용 테이블 `customers`, `products`, `orders`, `order_details`, `payments`, `prod`, `users2`, `orders2`를 새로 만듭니다(dvdrental의 `customer`, `payment`와 이름이 다릅니다). 교안 실습 스크립트 `cd9-Transaction실습 스크립트1(26).txt`와 코랩 노트북 `CD9-1.AWS_PostgreSQL_Deadlock_Colab.ipynb`, `CD9-1.동적SQL과 내장SQL 비교.ipynb`는 Drive의 `클라우드데이터베이스 실습/9장`에 있습니다.

> [!CONCEPT] ACID와 트랜잭션 종류
>
> | 원칙 | 의미 | 이 차시에서 확인하는 방법 |
> |---|---|---|
> | 원자성(Atomicity) | 모두 성공하거나 모두 실패 | 결제 오류 시 주문·재고 변경이 함께 취소 |
> | 일관성(Consistency) | 실행 후에도 제약조건을 만족 | 외래키 위반 주문이 저장되지 않음 |
> | 고립성(Isolation) | 동시 트랜잭션이 서로 간섭하지 않음 | 커밋 전 변경이 다른 세션에 보이지 않음 |
> | 지속성(Durability) | 커밋된 결과는 영구 저장 | 커밋 후 다른 세션에서 조회됨 |
>
> | 종류 | 동작 |
> |---|---|
> | 자동 커밋(Autocommit) | 문장 하나가 끝날 때마다 자동 COMMIT. pgAdmin·psql의 기본값 |
> | 명시적 트랜잭션 | `BEGIN` ~ `COMMIT` 또는 `ROLLBACK`으로 범위를 직접 지정 |
> | 암묵적 트랜잭션 | 자동 커밋을 끄면 첫 문장에서 트랜잭션이 자동으로 시작되고 COMMIT할 때까지 유지(Oracle·SQL Server 설정, psycopg2 기본값) |
> | SAVEPOINT | 트랜잭션 안의 중간 저장점. `ROLLBACK TO 이름`으로 그 지점까지만 취소 |

> [!ARCHITECTURE] 실습 아키텍처 다이어그램 - 두 세션과 하나의 DB
>
> ```
> [pgAdmin Query Tool 탭 1 = 세션 1] --\
>                                       >-- TCP 5432 --> [RDS PostgreSQL cd-pg-1234 / dvdrental]
> [pgAdmin Query Tool 탭 2 = 세션 2] --/                      └ pg_locks, pg_stat_activity로 관찰
> ```

## 실습 시작 전 · 계정과 콘솔 준비

교안 `09-1_트랜잭션_내장_외장SQL`를 보면서 진행합니다.

1. [AWS Management Console](https://console.aws.amazon.com/)에 로그인하고 리전이 **아시아 태평양(서울) ap-northeast-2**인지 확인합니다.
2. **RDS → 데이터베이스**에서 2-2에서 만든 `cd-pg-1234`의 상태를 확인합니다. **중지됨**이면 [[작업]] → **시작**을 클릭하고 **사용 가능**이 될 때까지 3~5분 기다립니다.
3. pgAdmin 4를 실행하고 `postgresqlLab` → **Databases → dvdrental**을 선택한 뒤 **Tools → Query Tool**을 엽니다.
4. Query Tool 탭 제목이 `dvdrental/postgres@postgresqlLab`인지 확인합니다. 접속이 안 되면 IP가 바뀐 경우가 많으므로 2-2 태스크 2의 28번 단계로 보안 그룹에 **내 IP**를 다시 추가합니다.

> [!NOTE] SQL 실행 방법
>
> Query Tool에서 여러 SQL을 적어 두고 실행할 문장만 드래그해 선택한 뒤 [[F5]]를 누르면 선택한 부분만 실행됩니다. 결과는 아래 **Data Output** 탭에 나옵니다.

## 태스크 1: 주문 처리 테이블 준비

1. 교안 실습 스크립트의 테이블과 초기 데이터를 만듭니다.

```sql
CREATE TABLE customers (
    customer_id   INTEGER PRIMARY KEY,
    customer_name VARCHAR(100) NOT NULL
);
CREATE TABLE products (
    product_id   INTEGER PRIMARY KEY,
    product_name VARCHAR(100) NOT NULL,
    price        NUMERIC(10,2) NOT NULL,
    stock        INTEGER NOT NULL
);
CREATE TABLE orders (
    order_id    INT PRIMARY KEY,
    customer_id INTEGER NOT NULL REFERENCES customers(customer_id),
    order_date  TIMESTAMP DEFAULT now()
);
CREATE TABLE order_details (
    order_detail_id INTEGER PRIMARY KEY,
    order_id   INTEGER NOT NULL REFERENCES orders(order_id),
    product_id INTEGER NOT NULL REFERENCES products(product_id),
    quantity   INTEGER NOT NULL
);
CREATE TABLE payments (
    payment_id   INTEGER PRIMARY KEY,
    order_id     INTEGER NOT NULL REFERENCES orders(order_id),
    amount       NUMERIC(10,2) NOT NULL,
    payment_date TIMESTAMP DEFAULT now()
);

INSERT INTO customers VALUES (1, '홍길동'), (2, '김철수');
INSERT INTO products VALUES
  (1, '노트북',      1500000, 10),
  (2, '무선 마우스',   30000, 50),
  (3, '모니터',       300000, 20);
SELECT * FROM products ORDER BY product_id;
```

✅ **태스크 완료**: 고객·상품·주문·주문 상세·결제 테이블을 만들었습니다.

## 태스크 2: 트랜잭션으로 주문 처리하기

### 2.1 정상 주문: COMMIT

2. 홍길동이 노트북 2대와 마우스 1개를 주문합니다. `BEGIN`부터 `COMMIT`까지 **한꺼번에 드래그해** [[F5]]로 실행합니다.

```sql
BEGIN;
    INSERT INTO orders (order_id, customer_id) VALUES (1, 1);
    INSERT INTO order_details VALUES (1, 1, 1, 2), (2, 1, 2, 1);
    UPDATE products SET stock = stock - 2 WHERE product_id = 1;
    UPDATE products SET stock = stock - 1 WHERE product_id = 2;
    INSERT INTO payments (payment_id, order_id, amount) VALUES (1, 1, 3030000);
COMMIT;

SELECT product_id, stock FROM products ORDER BY product_id;
```

> [!OUTPUT]
> ```
>  product_id | stock
> ------------+-------
>           1 |     8
>           2 |    49
>           3 |    20
> ```

### 2.2 결제 오류: 전체가 취소되는지 확인

3. 이번에는 결제 단계에서 **없는 주문 번호(10)**를 넣어 오류를 일으킵니다.

```sql
BEGIN;
    INSERT INTO orders (order_id, customer_id) VALUES (3, 1);
    INSERT INTO order_details VALUES (5, 3, 1, 2), (6, 3, 2, 1);
    UPDATE products SET stock = stock - 2 WHERE product_id = 1;
    UPDATE products SET stock = stock - 1 WHERE product_id = 2;
    INSERT INTO payments (payment_id, order_id, amount) VALUES (3, 10, 3030000);  -- 오류
COMMIT;
```

> [!OUTPUT]
> ```
> ERROR:  insert or update on table "payments" violates foreign key constraint "payments_order_id_fkey"
> DETAIL:  Key (order_id)=(10) is not present in table "orders".
> ```

4. 오류가 난 뒤 다른 SQL을 실행해 봅니다.

```sql
SELECT * FROM orders;
```

> [!OUTPUT]
> ```
> ERROR:  current transaction is aborted, commands ignored until end of transaction block
> ```

> [!CONCEPT] 왜 SELECT도 거부될까?
>
> PostgreSQL은 트랜잭션 안에서 오류가 나면 그 트랜잭션을 **실패 상태**로 표시하고, `ROLLBACK`(또는 `COMMIT`, 이때도 실제로는 롤백됨)으로 끝낼 때까지 다른 문장을 받지 않습니다. 오류 뒤의 `COMMIT`이 실행되더라도 결과는 `ROLLBACK`입니다.

5. `ROLLBACK;`을 실행하고 상태를 확인합니다.

```sql
ROLLBACK;
SELECT * FROM orders;                                    -- order_id 1만
SELECT product_id, stock FROM products ORDER BY 1;       -- 8, 49, 20 그대로
```

> [!NOTE] 확인 기준
>
> 주문 3과 주문 상세 5·6이 없고, 재고가 2.1 직후 값(8, 49, 20)과 같으면 **원자성**이 지켜진 것입니다.

### 2.3 BEGIN 없이 실행하면?

6. 같은 처리를 자동 커밋 상태(BEGIN 없음)로 한 줄씩 실행합니다.

```sql
INSERT INTO orders (order_id, customer_id) VALUES (4, 1);
INSERT INTO order_details VALUES (7, 4, 1, 2), (8, 4, 2, 1);
UPDATE products SET stock = stock - 2 WHERE product_id = 1;
UPDATE products SET stock = stock - 1 WHERE product_id = 2;
INSERT INTO payments (payment_id, order_id, amount) VALUES (4, 30, 30000);   -- 오류

SELECT o.order_id, p.payment_id
FROM orders o LEFT JOIN payments p ON o.order_id = p.order_id;
SELECT product_id, stock FROM products ORDER BY 1;
```

> [!NOTE] 확인 기준
>
> 주문 4는 결제(`payment_id`)가 NULL인 채로 남고, 재고는 6, 48로 줄어 있습니다. 결제 없이 재고만 빠진 **불일치 데이터**가 생겼습니다. 여러 단계가 한 업무인 경우 반드시 명시적 트랜잭션으로 묶어야 하는 이유입니다.

### 2.4 SAVEPOINT

7. 주문 4를 정리하면서 SAVEPOINT로 일부만 취소해 봅니다.

```sql
BEGIN;
    DELETE FROM order_details WHERE order_id = 4;
    DELETE FROM orders WHERE order_id = 4;
    UPDATE products SET stock = stock + 2 WHERE product_id = 1;
    SAVEPOINT before_mouse;
    UPDATE products SET stock = stock + 100 WHERE product_id = 2;   -- 실수
    ROLLBACK TO before_mouse;                                       -- 실수만 취소
    UPDATE products SET stock = stock + 1 WHERE product_id = 2;
COMMIT;

SELECT product_id, stock FROM products ORDER BY 1;    -- 8, 49, 20
```

✅ **태스크 완료**: COMMIT·ROLLBACK·SAVEPOINT로 원자성을 확인하고, 자동 커밋에서 생기는 불일치를 봤습니다.

## 태스크 3: 데드락 재현하기

### 3.1 두 세션 준비

8. 재고 테이블 `prod`를 만듭니다.

```sql
CREATE TABLE prod (prod_id INT NOT NULL UNIQUE, stock INT DEFAULT 0);
INSERT INTO prod VALUES (101, 10), (102, 10);
```

9. pgAdmin 트리에서 `dvdrental`을 선택하고 **Tools → Query Tool**을 한 번 더 열어 탭을 2개 만듭니다. 첫 탭을 **세션 1**, 둘째 탭을 **세션 2**라고 부릅니다. 각 탭에서 `SELECT pg_backend_pid();`를 실행해 서로 다른 번호(PID)가 나오는지 확인하고 기록합니다.

### 3.2 순환 대기 만들기

10. 아래 순서대로 **탭을 번갈아** 실행합니다.

| 순서 | 탭 | SQL | 결과 |
|---|---|---|---|
| ① | 세션 1 | `BEGIN;` `UPDATE prod SET stock = stock - 1 WHERE prod_id = 101;` | 101 잠금 획득 |
| ② | 세션 2 | `BEGIN;` `UPDATE prod SET stock = stock - 1 WHERE prod_id = 102;` | 102 잠금 획득 |
| ③ | 세션 1 | `UPDATE prod SET stock = stock + 5 WHERE prod_id = 102;` | 세션 2를 기다리며 **멈춤** |
| ④ | 세션 2 | `UPDATE prod SET stock = stock + 5 WHERE prod_id = 101;` | 약 1초 뒤 한쪽에 데드락 오류 |

11. ③에서 세션 1이 멈춰 있는 동안, 세 번째 Query Tool 탭(또는 세션 2 탭에서 ④ 실행 전)에서 잠금 상태를 관찰합니다.

```sql
SELECT pid, state, wait_event_type, wait_event,
       pg_blocking_pids(pid) AS blocked_by, left(query, 50) AS query
FROM pg_stat_activity
WHERE datname = 'dvdrental' AND state <> 'idle';

SELECT pid, locktype, mode, granted
FROM pg_locks
WHERE relation = 'prod'::regclass OR locktype = 'transactionid'
ORDER BY pid, granted;
```

> [!NOTE] 확인 기준
>
> 세션 1의 `wait_event_type`이 `Lock`, `blocked_by`에 세션 2의 PID가 보이고, `pg_locks`에 `granted = false`인 행이 있습니다.

12. ④를 실행하면 두 세션 중 한쪽에 아래 오류가 나옵니다.

> [!OUTPUT]
> ```
> ERROR:  deadlock detected
> DETAIL:  Process 12345 waits for ShareLock on transaction 801; blocked by process 12346.
> Process 12346 waits for ShareLock on transaction 800; blocked by process 12345.
> HINT:  See server log for query details.
> ```

13. 오류가 난 세션은 이미 실패 상태이므로 `ROLLBACK;`, 살아남은 세션도 `ROLLBACK;`을 실행해 실습 전 상태(10, 10)로 되돌립니다.

> [!CONCEPT] PostgreSQL은 데드락을 어떻게 풀까?
>
> 잠금을 `deadlock_timeout`(기본 1초) 이상 기다리면 PostgreSQL이 대기 관계를 검사해 **순환**을 찾고, 그중 한 트랜잭션을 즉시 오류(`40P01`)로 끝내 다른 쪽이 진행되게 합니다. 일정 시간 뒤 잠금을 포기하는 타임아웃 방식과 다릅니다. 예방법은 **모든 트랜잭션이 같은 순서로 자원을 잠그도록**(예: 항상 `prod_id`가 작은 것부터) 만드는 것입니다.

✅ **태스크 완료**: 두 세션으로 데드락을 만들고 잠금 대기를 관찰했습니다.

## 태스크 4: 내장 SQL과 동적 SQL

### 4.1 실습 데이터 만들기

14. 사용자 10만 명, 주문 50만 건을 `generate_series`로 만듭니다. 나이는 20~69세가 2,000명씩 고르게 들어갑니다.

```sql
CREATE TABLE users2 AS
SELECT g AS id, 'user' || g AS username, 20 + (g % 50) AS age
FROM generate_series(1, 100000) g;
ALTER TABLE users2 ADD PRIMARY KEY (id);

CREATE TABLE orders2 AS
SELECT g AS id,
       1 + floor(random() * 100000)::int AS user_id,
       round((random() * 600)::numeric, 2) AS amount,
       DATE '2025-01-01' + (g % 365) AS order_date
FROM generate_series(1, 500000) g;
ANALYZE users2; ANALYZE orders2;
```

### 4.2 pgAdmin에서 비교: 동적 SQL vs PREPARE

> [!CONCEPT] 내장 SQL과 동적 SQL
>
> | 구분 | 내장(고정·파라미터) SQL | 동적 SQL |
> |---|---|---|
> | 만드는 방법 | SQL 모양은 고정, 값만 `%s`·`$1` 자리에 바인딩 | 실행할 때 문자열을 이어 붙여 SQL 생성 |
> | 안전성 | 값이 SQL 문법으로 해석되지 않아 **SQL 인젝션 방지** | 입력값이 그대로 SQL이 되어 인젝션 위험 |
> | 유연성 | 열·테이블 이름은 바꿀 수 없음 | 조건·열·정렬을 자유롭게 조합 |
> | 실행 계획 재사용 | `PREPARE`(서버 측 준비)하면 가능 | 매번 새로 계획 |

15. 같은 조회를 동적 SQL(값을 직접 쓴 SQL)과 `PREPARE`/`EXECUTE`로 실행하고 실행 계획을 비교합니다.

```sql
-- 동적 SQL: 값이 SQL 문자열에 박혀 있음
EXPLAIN (ANALYZE, BUFFERS)
SELECT u.username, u.age, o.amount, o.order_date
FROM users2 u JOIN orders2 o ON u.id = o.user_id
WHERE u.age BETWEEN 30 AND 40 AND o.amount > 100;

-- 내장 SQL: 서버에 SQL 모양을 미리 준비하고 값만 전달
PREPARE prepared_query(INT, INT, NUMERIC) AS
SELECT u.username, u.age, o.amount, o.order_date
FROM users2 u JOIN orders2 o ON u.id = o.user_id
WHERE u.age BETWEEN $1 AND $2 AND o.amount > $3;

EXPLAIN (ANALYZE, BUFFERS) EXECUTE prepared_query(30, 40, 100);
DEALLOCATE prepared_query;
```

> [!NOTE] 확인 기준
>
> 두 계획 모두 `Hash Join`과 `Seq Scan`이고 `users2` 쪽 `rows=22000`(30~40세 11개 나이 × 2,000명)이 같습니다. 맨 아래 `Planning Time`과 `Execution Time`을 각각 기록합니다. 한 번 실행에서는 차이가 거의 없으며, 준비된 문장의 이점은 같은 SQL을 **수백 번 반복**할 때 계획 수립 시간을 아끼는 데서 나옵니다.

16. (선택) 교안의 함수·뷰 방식도 같은 계획인지 비교합니다.

```sql
CREATE OR REPLACE FUNCTION get_filtered_orders_func(p_min_age INT, p_max_age INT, p_amount NUMERIC)
RETURNS TABLE(username TEXT, age INT, amount NUMERIC, order_date DATE)
LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT u.username, u.age, o.amount, o.order_date
    FROM users2 u JOIN orders2 o ON u.id = o.user_id
    WHERE u.age BETWEEN p_min_age AND p_max_age AND o.amount > p_amount;
END;
$$;

EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM get_filtered_orders_func(30, 40, 100);
```

> [!NOTE] 확인 기준
>
> 함수 호출은 계획에 `Function Scan` 한 줄만 보여 내부 JOIN이 드러나지 않고, 결과를 임시로 모으느라 `temp read/written`이 생길 수 있습니다.

### 4.3 SQL 인젝션 확인

17. 사용자 이름을 입력받아 조회하는 상황을 흉내 냅니다. 입력값에 따옴표와 `OR` 조건을 넣으면, 동적 SQL은 그대로 SQL로 해석됩니다.

```sql
-- 입력값: user1' OR '1'='1
-- 동적 SQL로 이어 붙인 결과
SELECT count(*) FROM users2 WHERE username = 'user1' OR '1'='1';   -- 100000

-- 파라미터로 넘긴 경우: 입력 전체가 하나의 문자열 값
PREPARE find_user(TEXT) AS SELECT count(*) FROM users2 WHERE username = $1;
EXECUTE find_user('user1'' OR ''1''=''1');                          -- 0
DEALLOCATE find_user;
```

> [!WARNING] 입력값으로 SQL을 만들지 않습니다
>
> 동적 SQL은 한 사람만 찾으려던 조회가 **전체 10만 명**을 돌려줍니다. 로그인 화면이라면 암호 없이 통과하는 것과 같습니다. 애플리케이션에서는 Python f-string이나 `+`로 SQL을 만들지 말고 항상 파라미터 바인딩을 씁니다.

✅ **태스크 완료**: 내장 SQL과 동적 SQL의 실행 계획과 안전성을 비교했습니다.

> [!TROUBLESHOOTING]
>
> | 증상 | 원인 | 확인·해결 |
> |---|---|---|
> | `current transaction is aborted` | 트랜잭션 안에서 앞 문장이 오류 | `ROLLBACK;` 실행 후 다시 시작 |
> | 데드락 실습에서 ③이 멈추지 않음 | 두 탭이 같은 세션이거나 ①·②에서 `BEGIN` 누락(자동 커밋되어 잠금이 풀림) | 탭마다 `pg_backend_pid()`가 다른지 확인, `BEGIN` 포함 실행 |
> | 쿼리가 계속 실행 중 | 다른 세션이 잠금 보유 | 잠근 세션에서 `ROLLBACK`, 또는 `SELECT pg_cancel_backend(PID);` |
> | `prepared statement "prepared_query" already exists` | 같은 세션에서 다시 PREPARE | `DEALLOCATE prepared_query;` 후 재실행 |
> | `duplicate key value violates unique constraint "orders_pkey"` | 주문 번호 재사용 | 실습 순서대로 다른 번호 사용, 또는 정리 후 처음부터 |

### 제출

| 항목 | 내용 |
|---|---|
| 원자성 | 2.2 ROLLBACK 후 `orders`, `products` 조회 결과 |
| 불일치 | 2.3에서 결제 없이 남은 주문 4와 재고 |
| 데드락 | 11번 잠금 관찰 결과와 12번 `deadlock detected` 메시지 |
| 내장·동적 | 15번 두 실행 계획의 Planning·Execution Time, 17번 두 결과(100000, 0) |

## 리소스 정리

> [!WARNING]
> 실습이 끝나면 **반드시** RDS 인스턴스를 중지합니다. 다음 주차에도 사용하므로 삭제하지 않습니다.

### 태스크 1: 실습 객체 삭제

1. 아래 SQL을 실행합니다.

```sql
DROP FUNCTION IF EXISTS get_filtered_orders_func(INT, INT, NUMERIC);
DROP TABLE IF EXISTS payments, order_details, orders, products, customers, prod, orders2, users2;
```

### 태스크 2: 인스턴스 중지

2. **RDS 콘솔 → 데이터베이스**에서 `cd-pg-1234`를 선택하고 [[작업]] → **일시적으로 중지**를 클릭합니다.
3. 상태가 **중지 중 → 중지됨**으로 바뀌는지 확인합니다.

✅ **리소스 정리 완료**: 9-1 실습 테이블을 지우고 인스턴스를 중지했습니다.

## 💡 핵심 포인트 정리

🔒
**트랜잭션은 BEGIN ~ COMMIT**
여러 단계가 한 업무면 반드시 묶고, 오류가 나면 `ROLLBACK`으로 전부 되돌립니다.

🔁
**데드락은 순환 대기**
PostgreSQL이 감지해 한쪽을 끝내 줍니다. 자원을 잠그는 순서를 통일해 예방합니다.

🛡️
**파라미터 바인딩**
값만 따로 넘기면 SQL 인젝션이 막히고, PREPARE하면 반복 실행 시 계획을 재사용합니다.

## 코랩에서 실행할 경우

교안 Drive의 코랩 노트북으로도 같은 실습을 할 수 있습니다. 노트북은 AWS 키와 DB 암호를 **코랩 🔑 보안 비밀**(`AWS_ACCESS_KEY`, `AWS_SECRET_KEY`, `AWS_REGION`, `DB_PASSWORD` 등)에서만 읽고, 현재 코랩 IP를 보안 그룹에 자동 등록합니다.

| 가이드 태스크 | 코랩 노트북·셀 | 실행 위치 |
|---|---|---|
| 태스크 2 | 가이드 SQL을 `psycopg2`로 실행. psycopg2는 기본이 **자동 커밋 꺼짐**(암묵적 트랜잭션)이므로 `conn.commit()`/`conn.rollback()`으로 끝냄 | 코랩 → RDS |
| 태스크 3 | `CD9-1.AWS_PostgreSQL_Deadlock_Colab.ipynb` 1~6단계 셀(세션 1·2를 연결 2개로 만들어 데드락 재현, 4단계 후 120초 안에 5단계 실행) | 코랩 → RDS |
| 태스크 4 | `CD9-1.동적SQL과 내장SQL 비교.ipynb`: f-string(동적)과 `cur.execute(sql, params)`(파라미터)를 반복 실행해 시간 비교 | 코랩 → RDS |

> [!NOTE] psycopg2의 `%s`는 서버 측 PREPARE가 아닙니다
>
> psycopg2의 `cur.execute(sql, (30, 40))`는 값을 안전하게 이스케이프해 **클라이언트에서** SQL을 완성한 뒤 보냅니다. SQL 인젝션은 막지만 서버의 실행 계획 재사용은 일어나지 않습니다. 계획 재사용까지 보려면 4.2처럼 `PREPARE`/`EXECUTE`를 보내거나 psycopg 3(같은 문장을 여러 번 실행하면 자동으로 서버 측 준비)을 씁니다.

> [!WARNING] 권한과 비용
>
> AWS 액세스 키와 DB 암호는 노트북 코드에 쓰지 않고 보안 비밀에만 둡니다. 실습이 끝나면 노트북이 추가한 코랩 IP 규칙을 지우고 인스턴스를 중지합니다.
