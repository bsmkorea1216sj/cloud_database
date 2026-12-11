---
title: '서브쿼리와 중첩 서브쿼리'
week: 4
session: 2
awsServices:
  - Amazon RDS for PostgreSQL
learningObjectives:
  - 서브쿼리의 정의와 위치별 쓰임을 설명할 수 있습니다.
  - 중첩 서브쿼리와 EXISTS로 질의를 작성할 수 있습니다.
  - 서브쿼리와 JOIN의 차이를 비교할 수 있습니다.
---

> [!TIP]
> **서브쿼리(Subquery)**는 SQL 문 안에 들어 있는 또 다른 SELECT 문입니다. "가장 비싼 영화", "캐나다에 사는 고객"처럼 **다른 질의의 결과를 조건으로 쓰는** 질문을 한 문장으로 풀 수 있습니다. 이 실습에서는 WHERE·SELECT·FROM 절의 서브쿼리, 여러 단계로 겹친 중첩 서브쿼리, EXISTS를 작성하고 같은 질문을 JOIN으로 바꿔 비교합니다.

> [!DOWNLOAD]
> 사전 준비: RDS 인스턴스 `cd-pg-1234`와 `dvdrental`. 사전 구축되는 리소스는 없습니다.

> [!CONCEPT] 서브쿼리의 종류
>
> | 위치 | 이름 | 돌려주는 값 | 예 |
> |---|---|---|---|
> | `WHERE` | 조건 서브쿼리 | 값 1개(단일 행) 또는 목록(다중 행) | `WHERE rental_rate = (SELECT MAX(...))` |
> | `SELECT` | 스칼라 서브쿼리 | 행마다 값 1개 | 고객별 총 결제액 열 |
> | `FROM` | 인라인 뷰(파생 테이블) | 임시 테이블 | `FROM (SELECT ...) AS t` |
>
> - **비상관 서브쿼리**: 바깥 쿼리와 상관없이 혼자 실행할 수 있습니다
> - **상관 서브쿼리**: 바깥 쿼리의 열(`c.customer_id`)을 참조하므로 혼자 실행하면 오류가 나고, 바깥 행마다 다시 계산됩니다
> - **중첩 서브쿼리(Nested Query)**: 서브쿼리 안에 또 서브쿼리가 있는 계층 구조입니다

> [!ARCHITECTURE] 실습 아키텍처 다이어그램 - SQL 실습 환경
>
> ```
> [내 PC: pgAdmin 4 Query Tool] --TCP 5432--> [RDS PostgreSQL cd-pg-1234] --> dvdrental
> ```

## 실습 시작 전 · 계정과 콘솔 준비

교안 `04-2_서브쿼리와 중첩서브쿼리`를 보면서 진행합니다.

1. [AWS Management Console](https://console.aws.amazon.com/)에 로그인하고 리전이 **아시아 태평양(서울) ap-northeast-2**인지 확인합니다.
2. **RDS → 데이터베이스**에서 2-2에서 만든 `cd-pg-1234`의 상태를 확인합니다. **중지됨**이면 [[작업]] → **시작**을 클릭하고 **사용 가능**이 될 때까지 3~5분 기다립니다.
3. pgAdmin 4를 실행하고 `postgresqlLab` → **Databases → dvdrental**을 선택한 뒤 **Tools → Query Tool**을 엽니다.
4. Query Tool 탭 제목이 `dvdrental/postgres@postgresqlLab`인지 확인합니다. 접속이 안 되면 IP가 바뀐 경우가 많으므로 2-2 태스크 2의 28번 단계로 보안 그룹에 **내 IP**를 다시 추가합니다.

> [!NOTE] SQL 실행 방법
>
> Query Tool에서 여러 SQL을 적어 두고 실행할 문장만 드래그해 선택한 뒤 [[F5]]를 누르면 선택한 부분만 실행됩니다. 결과는 아래 **Data Output** 탭에 나옵니다.

## 태스크 1: WHERE 절 서브쿼리

### 1.1 단일 값과 비교

1. 대여료가 가장 비싼 영화를 찾습니다. 괄호 안 서브쿼리만 선택해 [[F5]]로 먼저 실행해 보면 `4.99`가 나옵니다.

```sql
SELECT title, rental_rate
FROM film
WHERE rental_rate = (SELECT MAX(rental_rate) FROM film)
LIMIT 5;
```

2. 평균보다 긴 영화 수를 셉니다.

```sql
SELECT COUNT(*) FROM film
WHERE length > (SELECT AVG(length) FROM film);
```

### 1.2 목록과 비교: IN

3. 고객 5번이 대여한 영화 제목을 구합니다.

```sql
SELECT DISTINCT title
FROM film
WHERE film_id IN (
    SELECT i.film_id
    FROM inventory i JOIN rental r ON i.inventory_id = r.inventory_id
    WHERE r.customer_id = 5
);
```

> [!NOTE] 확인 기준
>
> 서브쿼리가 값 **여러 개**를 돌려줄 때 `=`를 쓰면 `more than one row returned by a subquery used as an expression` 오류가 납니다. 여러 값이면 `IN`을 씁니다.

✅ **태스크 완료**: WHERE 절에서 단일 값·목록 서브쿼리를 썼습니다.

## 태스크 2: SELECT 절 서브쿼리(상관 서브쿼리)

4. 고객별 총 결제 금액을 열로 붙입니다. 서브쿼리가 바깥의 `c.customer_id`를 참조하므로 **서브쿼리만 따로 실행하면 오류**가 납니다.

```sql
SELECT customer_id, first_name, last_name,
       (SELECT SUM(amount)
        FROM payment
        WHERE customer_id = c.customer_id) AS total_payment
FROM customer c
WHERE customer_id <= 5;
```

> [!OUTPUT]
> ```
> customer_id | first_name | last_name | total_payment
> 1           | Mary       | Smith     | 114.70
> 2           | Patricia   | Johnson   | 123.74
> 3           | Linda      | Williams  | 130.76
> 4           | Barbara    | Jones     | 81.78
> 5           | Elizabeth  | Brown     | 134.65
> ```

5. 카테고리별 영화 수와 영화별 대여 건수를 구합니다.

```sql
SELECT name,
       (SELECT COUNT(*) FROM film_category fc
        WHERE fc.category_id = c.category_id) AS film_count
FROM category c
ORDER BY film_count DESC;

SELECT film_id, title,
       (SELECT COUNT(*)
        FROM inventory i JOIN rental r ON i.inventory_id = r.inventory_id
        WHERE i.film_id = f.film_id) AS rental_count
FROM film f
ORDER BY rental_count DESC
LIMIT 10;
```

✅ **태스크 완료**: 행마다 계산되는 상관 서브쿼리로 열을 만들었습니다.

## 태스크 3: 중첩 서브쿼리

### 3.1 세 단계 중첩: 캐나다 고객

6. 국가 → 도시 → 주소 → 고객 순서로 안쪽부터 범위를 좁힙니다. 이 쿼리는 비상관이라 안쪽 서브쿼리를 하나씩 선택해 실행해 볼 수 있습니다.

```sql
SELECT first_name, last_name
FROM customer
WHERE address_id IN (
    SELECT address_id FROM address
    WHERE city_id IN (
        SELECT city_id FROM city
        WHERE country_id = (
            SELECT country_id FROM country WHERE country = 'Canada'
        )
    )
);
```

> [!OUTPUT]
> ```
> first_name | last_name
> Loretta    | Carpenter
> Curtis     | Irby
> Darrell    | Power
> Derrick    | Bourque
> Troy       | Quigley
> (5 rows)
> ```

### 3.2 조건 두 개에 각각 서브쿼리

7. 직원 Mike가 처리한 결제 중 전체 최대 금액과 같은 결제를 찾습니다.

```sql
SELECT payment_id, amount
FROM payment
WHERE staff_id = (SELECT staff_id FROM staff WHERE first_name = 'Mike')
  AND amount   = (SELECT MAX(amount) FROM payment);
```

✅ **태스크 완료**: 여러 단계로 겹친 서브쿼리를 작성했습니다.

## 태스크 4: EXISTS

8. `EXISTS`는 서브쿼리 결과가 **한 행이라도 있으면 참**입니다. 값을 돌려받을 필요가 없으므로 `SELECT 1`을 관례로 씁니다. PostgreSQL은 내부적으로 세미 조인(Semi Join)으로 처리해, 조건을 만족하는 첫 행을 찾으면 더 보지 않습니다.

```sql
-- 캐나다 거주 고객 (EXISTS 버전)
SELECT first_name, last_name
FROM customer c
WHERE EXISTS (
    SELECT 1
    FROM address a
    JOIN city ci    ON a.city_id = ci.city_id
    JOIN country co ON ci.country_id = co.country_id
    WHERE co.country = 'Canada'
      AND c.address_id = a.address_id
);

-- 한 번도 대여하지 않은 영화
SELECT film_id, title
FROM film f
WHERE NOT EXISTS (
    SELECT 1 FROM inventory i JOIN rental r ON i.inventory_id = r.inventory_id
    WHERE i.film_id = f.film_id
);
```

> [!NOTE] 확인 기준
>
> EXISTS 버전도 태스크 3.1과 같은 5명이 나와야 합니다. 국가 이름은 `'Canada'`처럼 첫 글자가 대문자입니다. 교안의 `'canada'`(소문자)로 쓰면 0건이 나옵니다.

✅ **태스크 완료**: EXISTS와 NOT EXISTS로 존재 여부를 조건으로 썼습니다.

## 태스크 5: 서브쿼리와 JOIN 비교

9. 같은 질문을 두 방식으로 작성하고 결과가 같은지 확인합니다.

```sql
-- 고객 7번이 대여한 영화: 중첩 서브쿼리
SELECT DISTINCT f.title
FROM film f
WHERE f.film_id IN (
    SELECT i.film_id FROM inventory i
    WHERE i.inventory_id IN (SELECT r.inventory_id FROM rental r WHERE r.customer_id = 7)
);

-- 같은 질문: JOIN
SELECT DISTINCT f.title
FROM film f
JOIN inventory i ON f.film_id = i.film_id
JOIN rental r    ON i.inventory_id = r.inventory_id
WHERE r.customer_id = 7;
```

10. 고객 7번의 총 결제액도 두 방식으로 구합니다.

```sql
SELECT customer_id, first_name, last_name,
       (SELECT SUM(amount) FROM payment WHERE customer_id = c.customer_id) AS total_payment
FROM customer c WHERE customer_id = 7;

SELECT c.customer_id, c.first_name, c.last_name, SUM(p.amount) AS total_payment
FROM customer c JOIN payment p ON c.customer_id = p.customer_id
WHERE c.customer_id = 7
GROUP BY c.customer_id, c.first_name, c.last_name;
```

| 방식 | 장점 | 주의 |
|---|---|---|
| `IN` 서브쿼리 | 질문 순서대로 읽기 쉬움 | 결과 목록이 매우 크면 느려질 수 있음 |
| `EXISTS` | 존재 여부만 확인, 첫 행에서 멈춤 | 값을 가져올 수 없음 |
| `JOIN` | 여러 테이블의 열을 함께 출력, 가독성이 좋음 | 1:N 관계에서 행이 늘어나므로 `DISTINCT`·집계가 필요할 수 있음 |

> [!CONCEPT] 언제 무엇을 쓸까?
>
> **조건으로 거르기만** 하면 EXISTS(또는 IN), **여러 테이블의 열을 함께 보여 줘야** 하면 JOIN이 알맞습니다. PostgreSQL 옵티마이저는 IN·EXISTS를 JOIN과 비슷한 계획으로 바꾸는 경우가 많으므로, 성능이 궁금하면 10-2 차시에서 배울 `EXPLAIN`으로 확인합니다.

✅ **태스크 완료**: 같은 질문을 서브쿼리와 JOIN으로 작성해 비교했습니다.

> [!TROUBLESHOOTING]
>
> | 증상 | 원인 | 확인·해결 |
> |---|---|---|
> | `more than one row returned by a subquery used as an expression` | `=` 뒤 서브쿼리가 여러 행 | `IN`으로 바꾸거나 서브쿼리에 `LIMIT 1`·집계 추가 |
> | `missing FROM-clause entry for table "c"` | 상관 서브쿼리만 선택해 실행 | 바깥 쿼리까지 함께 선택해 실행 |
> | `subquery in FROM must have an alias` | 인라인 뷰에 별칭 없음 | `FROM (SELECT ...) AS t` |
> | NOT IN 결과가 0건 | 서브쿼리 결과에 NULL이 섞임 | `NOT EXISTS`를 쓰거나 서브쿼리에 `WHERE 열 IS NOT NULL` 추가 |

### 제출

| 항목 | 내용 |
|---|---|
| SQL 1 | 평균 결제 금액보다 큰 결제를 한 번이라도 한 고객 수 |
| SQL 2 | 'Action' 카테고리에 속한 영화 제목(서브쿼리 버전과 JOIN 버전) |
| SQL 3 | 한 번도 결제하지 않은 고객(`NOT EXISTS`) |

## 리소스 정리

> [!WARNING]
> 실습이 끝나면 **반드시** RDS 인스턴스를 중지합니다. 다음 주차에도 사용하므로 삭제하지 않습니다.

### 태스크 1: 인스턴스 중지

1. **RDS 콘솔 → 데이터베이스**에서 `cd-pg-1234`를 선택하고 [[작업]] → **일시적으로 중지**를 클릭합니다.
2. 상태가 **중지 중 → 중지됨**으로 바뀌는지 확인합니다.

✅ **리소스 정리 완료**: 인스턴스를 중지했습니다.

## 💡 핵심 포인트 정리

🪆
**쿼리 안의 쿼리**
WHERE에는 조건, SELECT에는 열, FROM에는 임시 테이블로 서브쿼리를 씁니다.

🔗
**상관 서브쿼리는 행마다 다시 계산**
바깥 열을 참조하므로 혼자 실행할 수 없습니다.

⚖️
**거르기는 EXISTS, 보여 주기는 JOIN**
같은 질문이라도 목적에 따라 알맞은 방식을 고릅니다.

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
| 태스크 1~2 | 셀 2~3: WHERE·SELECT 절 서브쿼리 | 코랩 → RDS |
| 태스크 3~4 | 셀 4: 중첩 서브쿼리, EXISTS | 코랩 → RDS |
| 태스크 5 | 셀 5: 서브쿼리와 JOIN 결과를 `DataFrame.equals`로 비교 | 코랩 → RDS |

> [!WARNING] 권한과 비용
>
> DB 암호는 코드에 쓰지 말고 **보안 비밀**에서 불러옵니다. 5432 포트를 `0.0.0.0/0`으로 열어 둔 채 두면 누구나 접속을 시도할 수 있으므로, 실습이 끝나면 인바운드 규칙을 **내 IP**로 되돌리고 인스턴스를 중지합니다.
