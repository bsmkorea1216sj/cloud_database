---
title: '프로시저와 함수'
week: 4
session: 3
awsServices:
  - Amazon RDS for PostgreSQL
learningObjectives:
  - 저장 프로시저를 문법에 맞게 작성하고 호출할 수 있습니다.
  - 함수의 활용 목적을 설명할 수 있습니다.
  - 목적에 맞는 사용자 정의 함수를 만들 수 있습니다.
---

> [!TIP]
> 자주 쓰는 SQL 묶음을 데이터베이스 안에 이름 붙여 저장해 두면, 다음부터는 한 줄로 호출할 수 있습니다. 이 실습에서는 PostgreSQL의 절차형 언어 **PL/pgSQL**로 **저장 프로시저(Procedure)**와 **사용자 정의 함수(User Defined Function)**를 만들고, 매개변수·조건문·반복문·테이블 반환을 익힙니다.

> [!DOWNLOAD]
> 사전 준비: RDS 인스턴스 `cd-pg-1234`와 `dvdrental`. 원본 `customer` 테이블을 보호하기 위해 복사본 `cp_customer`를 만들어 씁니다.

> [!CONCEPT] 프로시저와 함수
>
> | 구분 | 프로시저(PROCEDURE) | 함수(FUNCTION) |
> |---|---|---|
> | 호출 | `CALL 이름(...)` | `SELECT 이름(...)`, 쿼리 안 어디서나 |
> | 반환값 | 없음(OUT 매개변수로 전달 가능) | 반드시 있음(`RETURNS`) |
> | 트랜잭션 제어 | 안에서 `COMMIT`·`ROLLBACK` 가능 | 불가 |
> | 주 용도 | 데이터 변경 작업 묶음(배치, 정리 작업) | 계산·변환, 조회 결과 반환 |
>
> 공통 장점: **반복 작업 자동화**, **비즈니스 로직 캡슐화**, 네트워크 왕복 감소로 **성능 향상**, 테이블 직접 접근 대신 실행 권한만 주는 **보안 강화**, 한 곳만 고치면 되는 **유지 보수 편리성**

> [!ARCHITECTURE] 실습 아키텍처 다이어그램 - SQL 실습 환경
>
> ```
> [내 PC: pgAdmin 4 Query Tool] --TCP 5432--> [RDS PostgreSQL cd-pg-1234] --> dvdrental
> ```

## 실습 시작 전 · 계정과 콘솔 준비

교안 `04-3_Procedure_function`를 보면서 진행합니다.

1. [AWS Management Console](https://console.aws.amazon.com/)에 로그인하고 리전이 **아시아 태평양(서울) ap-northeast-2**인지 확인합니다.
2. **RDS → 데이터베이스**에서 2-2에서 만든 `cd-pg-1234`의 상태를 확인합니다. **중지됨**이면 [[작업]] → **시작**을 클릭하고 **사용 가능**이 될 때까지 3~5분 기다립니다.
3. pgAdmin 4를 실행하고 `postgresqlLab` → **Databases → dvdrental**을 선택한 뒤 **Tools → Query Tool**을 엽니다.
4. Query Tool 탭 제목이 `dvdrental/postgres@postgresqlLab`인지 확인합니다. 접속이 안 되면 IP가 바뀐 경우가 많으므로 2-2 태스크 2의 28번 단계로 보안 그룹에 **내 IP**를 다시 추가합니다.

> [!NOTE] SQL 실행 방법
>
> Query Tool에서 여러 SQL을 적어 두고 실행할 문장만 드래그해 선택한 뒤 [[F5]]를 누르면 선택한 부분만 실행됩니다. 결과는 아래 **Data Output** 탭에 나옵니다.

## 태스크 1: 실습용 복사 테이블 만들기

1. 원본을 직접 지우거나 고치지 않도록 `customer`를 복사합니다.

```sql
DROP TABLE IF EXISTS cp_customer;
CREATE TABLE cp_customer AS SELECT * FROM customer;
ALTER TABLE cp_customer ADD COLUMN points INT DEFAULT 0;
SELECT COUNT(*), SUM(points) FROM cp_customer;
```

> [!OUTPUT]
> ```
> count | sum
> 599   | 0
> ```

> [!IMPORTANT] 왜 복사본을 쓸까?
>
> 원본 `customer`는 `rental`, `payment`가 외래 키로 참조하고 있어서 고객을 지우려 하면 `violates foreign key constraint` 오류가 나고, 성공하더라도 다른 실습 결과가 달라집니다. 6-1 차시에서 테이블 복사를 자세히 다룹니다.

✅ **태스크 완료**: 실습용 복사 테이블을 만들었습니다.

## 태스크 2: 저장 프로시저

### 2.1 기본 구조와 호출

2. 매개변수 없는 프로시저: 비활성 고객을 지웁니다. 본문은 `$$ ... $$` 사이에 씁니다.

```sql
CREATE OR REPLACE PROCEDURE up_delete_inactive_customers()
LANGUAGE plpgsql
AS $$
BEGIN
    DELETE FROM cp_customer WHERE active = 0;
END;
$$;

CALL up_delete_inactive_customers();
SELECT COUNT(*) FROM cp_customer;
```

> [!NOTE] 확인 기준
>
> 비활성 고객 15명이 지워져 `584`가 나오면 됩니다. pgAdmin 왼쪽 **Schemas → public → Procedures**를 새로 고치면 `up_delete_inactive_customers`가 보입니다.

### 2.2 IN 매개변수: 포인트 적립

3. 고객 ID와 포인트를 받아 적립합니다.

```sql
CREATE OR REPLACE PROCEDURE up_increase_customer_points(IN p_customer_id INT, IN p_points INT)
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE cp_customer
    SET points = points + p_points
    WHERE customer_id = p_customer_id;
END;
$$;

CALL up_increase_customer_points(1, 10);
CALL up_increase_customer_points(1, 5);
SELECT customer_id, first_name, points FROM cp_customer WHERE customer_id = 1;
```

> [!OUTPUT]
> ```
> customer_id | first_name | points
> 1           | Mary       | 15
> ```

### 2.3 OUT 매개변수

4. 결과를 OUT 매개변수로 돌려받습니다. 호출할 때 OUT 자리에는 `NULL`을 넣습니다.

```sql
CREATE OR REPLACE PROCEDURE up_get_customer_email(IN p_customer_id INT, OUT p_email VARCHAR)
LANGUAGE plpgsql
AS $$
BEGIN
    SELECT c.email INTO p_email FROM customer c WHERE c.customer_id = p_customer_id;
END;
$$;

CALL up_get_customer_email(341, NULL);
```

> [!OUTPUT]
> ```
> p_email
> peter.menard@sakilacustomer.org
> ```

### 2.4 IF와 LOOP

5. 변수는 `DECLARE`에서 선언하고, 메시지는 `RAISE NOTICE`로 출력합니다. 출력은 pgAdmin 결과 창의 **Messages** 탭에 나옵니다.

```sql
CREATE OR REPLACE PROCEDURE up_check_customer_active(p_customer_id INT)
LANGUAGE plpgsql
AS $$
DECLARE
    v_active INT;
BEGIN
    SELECT active INTO v_active FROM customer WHERE customer_id = p_customer_id;
    IF v_active = 1 THEN
        RAISE NOTICE '고객 ID % 는 활성 상태입니다.', p_customer_id;
    ELSE
        RAISE NOTICE '고객 ID % 는 비활성 상태입니다.', p_customer_id;
    END IF;
END;
$$;

CALL up_check_customer_active(5);
CALL up_check_customer_active(16);
```

6. `FOR ... IN SELECT ... LOOP`로 조회 결과를 한 행씩 처리하고, `EXIT WHEN`으로 멈춥니다.

```sql
CREATE OR REPLACE PROCEDURE up_loop_rental_list()
LANGUAGE plpgsql
AS $$
DECLARE
    v_rental_id INT;
    v_count     INT := 0;
BEGIN
    FOR v_rental_id IN SELECT rental_id FROM rental ORDER BY rental_id LOOP
        RAISE NOTICE '대여 ID : %', v_rental_id;
        v_count := v_count + 1;
        EXIT WHEN v_count >= 5;
    END LOOP;
END;
$$;

CALL up_loop_rental_list();
```

> [!OUTPUT]
> ```
> NOTICE:  고객 ID 5 는 활성 상태입니다.
> NOTICE:  고객 ID 16 는 비활성 상태입니다.
> NOTICE:  대여 ID : 1
> NOTICE:  대여 ID : 2
> ...
> NOTICE:  대여 ID : 5
> CALL
> ```

✅ **태스크 완료**: 매개변수·조건문·반복문이 있는 프로시저를 만들고 호출했습니다.

## 태스크 3: 사용자 정의 함수

### 3.1 값 하나를 돌려주는 함수

7. 이름 합치기, 세금 계산, 상태 문자열 변환 함수를 만들고 쿼리 안에서 호출합니다.

```sql
CREATE OR REPLACE FUNCTION fn_get_full_name(fname TEXT, lname TEXT)
RETURNS TEXT AS $$
BEGIN
    RETURN fname || ' ' || lname;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION fn_add_tax(amount NUMERIC)
RETURNS NUMERIC AS $$
BEGIN
    RETURN round(amount * 1.10, 2);
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION fn_get_status(active INT)
RETURNS TEXT AS $$
BEGIN
    IF active = 1 THEN RETURN 'Active'; ELSE RETURN 'Inactive'; END IF;
END;
$$ LANGUAGE plpgsql;

SELECT fn_get_full_name(first_name, last_name) AS full_name,
       fn_get_status(active) AS status
FROM customer LIMIT 3;

SELECT payment_id, amount, fn_add_tax(amount) AS with_tax FROM payment LIMIT 3;
```

### 3.2 반복문이 있는 함수

8. 기준 금액보다 대체 비용이 비싼 영화 수를 셉니다.

```sql
CREATE OR REPLACE FUNCTION fn_count_more_expensive(base_cost NUMERIC)
RETURNS INTEGER AS $$
DECLARE
    f RECORD;
    counter INTEGER := 0;
BEGIN
    FOR f IN SELECT replacement_cost FROM film LOOP
        IF f.replacement_cost > base_cost THEN
            counter := counter + 1;
        END IF;
    END LOOP;
    RETURN counter;
END;
$$ LANGUAGE plpgsql;

SELECT fn_count_more_expensive(20.00) AS by_loop,
       (SELECT COUNT(*) FROM film WHERE replacement_cost > 20.00) AS by_sql;
```

> [!NOTE] 확인 기준
>
> `by_loop`과 `by_sql`이 같은 값이어야 합니다. 같은 결과라면 반복문보다 SQL 한 문장이 훨씬 빠릅니다. 반복문은 한 행씩 다른 처리를 해야 할 때만 씁니다.

### 3.3 테이블을 돌려주는 함수

9. `RETURNS TABLE(...)`과 `RETURN QUERY`로 조회 결과 전체를 돌려줍니다. `rating` 열은 dvdrental이 정의한 사용자 타입 `mpaa_rating`입니다.

```sql
CREATE OR REPLACE FUNCTION fn_films_by_category(cat_name TEXT)
RETURNS TABLE(title VARCHAR(255), rating mpaa_rating) AS $$
BEGIN
    RETURN QUERY
    SELECT f.title, f.rating
    FROM film f
    JOIN film_category fc ON f.film_id = fc.film_id
    JOIN category c       ON fc.category_id = c.category_id
    WHERE c.name = cat_name;
END;
$$ LANGUAGE plpgsql;

SELECT * FROM fn_films_by_category('Action') LIMIT 5;
```

10. 고객 번호를 넣으면 대여 이력을 보여 주는 함수를 만듭니다.

```sql
CREATE OR REPLACE FUNCTION fn_rental_history(in_customer_id INT)
RETURNS TABLE(customer_id INT, first_name VARCHAR(45), last_name VARCHAR(45),
              title VARCHAR(255), rating mpaa_rating, amount NUMERIC(5,2),
              rental_date TIMESTAMP, return_date TIMESTAMP) AS $$
BEGIN
    RETURN QUERY
    SELECT c.customer_id, c.first_name, c.last_name, f.title, f.rating,
           p.amount, r.rental_date, r.return_date
    FROM rental r
    JOIN inventory iv ON r.inventory_id = iv.inventory_id
    JOIN film f       ON iv.film_id = f.film_id
    JOIN payment p    ON r.rental_id = p.rental_id
    JOIN customer c   ON c.customer_id = p.customer_id
    WHERE c.customer_id = in_customer_id
    ORDER BY r.rental_date DESC;
END;
$$ LANGUAGE plpgsql;

SELECT * FROM fn_rental_history(341) LIMIT 5;
```

✅ **태스크 완료**: 값과 테이블을 돌려주는 함수를 만들고 쿼리에서 호출했습니다.

> [!TROUBLESHOOTING]
>
> | 증상 | 원인 | 확인·해결 |
> |---|---|---|
> | `column reference "customer_id" is ambiguous` | `RETURNS TABLE`의 열 이름과 테이블 열 이름이 같음 | 쿼리 안 열마다 `c.customer_id`처럼 테이블 별칭을 붙이기 |
> | `structure of query does not match function result type` | 반환 열의 타입·순서 불일치 | `RETURNS TABLE`의 타입을 실제 열 타입과 맞추기(`information_schema.columns`로 확인) |
> | `procedure ... does not exist` | 함수를 `CALL`했거나 매개변수 타입이 다름 | 프로시저는 `CALL`, 함수는 `SELECT`로 호출하고 인자 개수·타입 확인 |
> | NOTICE가 안 보임 | 결과 창의 다른 탭을 보고 있음 | 하단 **Messages** 탭 확인 |
> | `unterminated dollar-quoted string` | 본문 일부만 선택해 실행 | `CREATE`부터 마지막 `$$;`까지 전체를 선택해 실행 |

### 제출

| 항목 | 내용 |
|---|---|
| 프로시저 | 고객 ID를 받아 `cp_customer`의 `active`를 1로 바꾸고 `RAISE NOTICE`로 결과를 알리는 `up_activate_customer` |
| 함수 1 | 대여 기간(일)을 받아 3일 이하 `'단기'`, 6일 이하 `'보통'`, 그 외 `'장기'`를 돌려주는 `fn_rental_level` |
| 함수 2 | 카테고리 이름을 받아 그 카테고리의 총매출을 돌려주는 `fn_category_sales` |

## 리소스 정리

> [!WARNING]
> 실습이 끝나면 **반드시** RDS 인스턴스를 중지합니다. 다음 주차에도 사용하므로 삭제하지 않습니다.

### 태스크 1: 실습 객체 삭제

1. 아래 SQL을 실행합니다. 만든 프로시저·함수를 남겨 두고 싶으면 `DROP TABLE` 줄만 실행합니다.

```sql
DROP TABLE IF EXISTS cp_customer;
DROP PROCEDURE IF EXISTS up_delete_inactive_customers, up_increase_customer_points,
    up_get_customer_email, up_check_customer_active, up_loop_rental_list;
DROP FUNCTION IF EXISTS fn_get_full_name, fn_add_tax, fn_get_status,
    fn_count_more_expensive, fn_films_by_category, fn_rental_history;
```

### 태스크 2: 인스턴스 중지

2. **RDS 콘솔 → 데이터베이스**에서 `cd-pg-1234`를 선택하고 [[작업]] → **일시적으로 중지**를 클릭합니다.
3. 상태가 **중지 중 → 중지됨**으로 바뀌는지 확인합니다.

✅ **리소스 정리 완료**: 실습 객체를 지우고 인스턴스를 중지했습니다.

## 💡 핵심 포인트 정리

📦
**프로시저는 CALL, 함수는 SELECT**
변경 작업 묶음은 프로시저, 값 계산과 조회 결과 반환은 함수로 만듭니다.

🧱
**PL/pgSQL의 기본 블록**
DECLARE(변수) → BEGIN(본문) → END, 본문은 `$$ ... $$`로 감쌉니다.

⚡
**반복문보다 SQL 한 문장**
같은 결과면 집합 단위 SQL이 빠릅니다. 반복문은 행마다 다른 처리가 필요할 때 씁니다.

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
| 태스크 1 | 셀 2: `cp_customer` 생성 | 코랩 → RDS |
| 태스크 2 | 셀 3: 프로시저 생성·`CALL`(NOTICE는 `conn.notices` 출력) | 코랩 → RDS |
| 태스크 3 | 셀 4: 함수 생성과 `q()` 조회 | 코랩 → RDS |
| 정리 | 셀 5: `DROP` 문 실행 | 코랩 → RDS |

> [!WARNING] 권한과 비용
>
> DB 암호는 코드에 쓰지 말고 **보안 비밀**에서 불러옵니다. 5432 포트를 `0.0.0.0/0`으로 열어 둔 채 두면 누구나 접속을 시도할 수 있으므로, 실습이 끝나면 인바운드 규칙을 **내 IP**로 되돌리고 인스턴스를 중지합니다.
