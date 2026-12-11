---
title: '뷰와 Pivot·Unpivot'
week: 5
session: 3
awsServices:
  - Amazon RDS for PostgreSQL
learningObjectives:
  - 뷰의 정의와 사용 목적을 설명할 수 있습니다.
  - 뷰를 만들고 수정할 수 있습니다.
  - Pivot과 Unpivot으로 데이터 모양을 바꿀 수 있습니다.
---

> [!TIP]
> 자주 쓰는 복잡한 JOIN을 매번 다시 쓰는 대신 **뷰(View)**로 저장해 두면 테이블처럼 간단히 조회할 수 있습니다. 이 실습에서는 뷰를 만들고 고치고, `WITH CHECK OPTION`으로 뷰를 통한 잘못된 변경을 막아 봅니다. 이어서 보고서용으로 행을 열로 돌리는 **Pivot**과 그 반대인 **Unpivot**을 CASE와 UNION ALL로 구현합니다.

> [!DOWNLOAD]
> 사전 준비: RDS 인스턴스 `cd-pg-1234`와 `dvdrental`. 태스크 4에서 5-2 차시에 만든 `medical_claims` 테이블을 씁니다(없으면 `medical_claims_load.sql`을 다시 실행).

> [!CONCEPT] 뷰(View)란?
>
> 하나 이상의 테이블을 기반으로 한 **가상 테이블**입니다. 데이터를 따로 저장하지 않고, 조회할 때마다 저장된 SELECT 문을 실행합니다.
>
> | 목적 | 설명 |
> |---|---|
> | 보안 | 민감한 열(암호, 연락처)을 뺀 뷰만 권한을 주어 공개 |
> | 복잡한 쿼리 단순화 | 여러 테이블 JOIN을 이름 하나로 |
> | 일관성 | 모든 사용자가 같은 계산식(매출, 상태)을 사용 |
>
> 결과를 실제로 저장해 빠르게 읽고 싶으면 **구체화된 뷰(Materialized View)**를 쓰고 `REFRESH MATERIALIZED VIEW`로 갱신합니다.

> [!ARCHITECTURE] 실습 아키텍처 다이어그램 - SQL 실습 환경
>
> ```
> [내 PC: pgAdmin 4 Query Tool] --TCP 5432--> [RDS PostgreSQL cd-pg-1234] --> dvdrental
> ```

## 실습 시작 전 · 계정과 콘솔 준비

교안 `05-3_View_Pivot_unpivot`를 보면서 진행합니다.

1. [AWS Management Console](https://console.aws.amazon.com/)에 로그인하고 리전이 **아시아 태평양(서울) ap-northeast-2**인지 확인합니다.
2. **RDS → 데이터베이스**에서 2-2에서 만든 `cd-pg-1234`의 상태를 확인합니다. **중지됨**이면 [[작업]] → **시작**을 클릭하고 **사용 가능**이 될 때까지 3~5분 기다립니다.
3. pgAdmin 4를 실행하고 `postgresqlLab` → **Databases → dvdrental**을 선택한 뒤 **Tools → Query Tool**을 엽니다.
4. Query Tool 탭 제목이 `dvdrental/postgres@postgresqlLab`인지 확인합니다. 접속이 안 되면 IP가 바뀐 경우가 많으므로 2-2 태스크 2의 28번 단계로 보안 그룹에 **내 IP**를 다시 추가합니다.

> [!NOTE] SQL 실행 방법
>
> Query Tool에서 여러 SQL을 적어 두고 실행할 문장만 드래그해 선택한 뒤 [[F5]]를 누르면 선택한 부분만 실행됩니다. 결과는 아래 **Data Output** 탭에 나옵니다.

## 태스크 1: 뷰 만들고 조회하기

1. 교안의 예제 뷰 다섯 개를 만듭니다.

```sql
CREATE VIEW action_movies AS
SELECT f.film_id, f.title, c.name AS category
FROM film f
JOIN film_category fc ON f.film_id = fc.film_id
JOIN category c       ON fc.category_id = c.category_id
WHERE c.name = 'Action';

CREATE VIEW staff_summary AS
SELECT staff_id, first_name, last_name, email, store_id FROM staff;

CREATE VIEW rental_summary AS
SELECT r.rental_id, c.first_name, c.last_name, f.title, r.rental_date, r.return_date
FROM rental r
JOIN customer c  ON r.customer_id = c.customer_id
JOIN inventory i ON r.inventory_id = i.inventory_id
JOIN film f      ON i.film_id = f.film_id;

CREATE VIEW top_rented_movies AS
SELECT f.film_id, f.title, COUNT(r.rental_id) AS rental_count
FROM rental r
JOIN inventory i ON r.inventory_id = i.inventory_id
JOIN film f      ON i.film_id = f.film_id
GROUP BY f.film_id, f.title
ORDER BY rental_count DESC
LIMIT 10;

CREATE VIEW payment_summary AS
SELECT p.payment_id, c.first_name, c.last_name, p.amount, p.payment_date
FROM payment p JOIN customer c ON p.customer_id = c.customer_id;
```

2. 뷰를 테이블처럼 조회합니다.

```sql
SELECT COUNT(*) FROM action_movies;
SELECT * FROM top_rented_movies;
SELECT * FROM rental_summary WHERE return_date IS NULL LIMIT 5;
```

> [!NOTE] 확인 기준
>
> `action_movies`는 64건이고, pgAdmin **Schemas → public → Views**를 새로 고치면 만든 뷰 5개가 dvdrental 기본 뷰 7개와 함께 보여야 합니다.

### 1.1 뷰 수정과 삭제

3. 열을 추가할 때는 `CREATE OR REPLACE VIEW`를 씁니다. 기존 열의 순서·이름·타입을 바꾸려면 `DROP VIEW` 후 다시 만듭니다.

```sql
CREATE OR REPLACE VIEW staff_summary AS
SELECT staff_id, first_name, last_name, email, store_id, active
FROM staff;
```

✅ **태스크 완료**: 뷰를 만들고 조회하고 수정했습니다.

## 태스크 2: 뷰로 데이터 변경과 WITH CHECK OPTION

### 2.1 단순 뷰는 변경 가능

PostgreSQL은 **테이블 하나로 만든 단순한 뷰**(JOIN·집계·DISTINCT·LIMIT 없음)에 대해 INSERT·UPDATE·DELETE를 원본 테이블로 전달합니다.

4. 원본 보호를 위해 복사 테이블로 실습합니다.

```sql
CREATE TABLE cp_customer AS SELECT * FROM customer;
CREATE VIEW customer_view AS
SELECT customer_id, first_name, last_name, email
FROM cp_customer
WHERE active = 1;

UPDATE customer_view SET email = 'new@example.com' WHERE customer_id = 5;
SELECT customer_id, email FROM cp_customer WHERE customer_id = 5;
```

> [!OUTPUT]
> ```
> customer_id | email
> 5           | new@example.com
> ```

5. JOIN이 들어간 뷰는 바로 수정할 수 없습니다.

```sql
UPDATE rental_summary SET title = 'X' WHERE rental_id = 1;
```

> [!OUTPUT]
> ```
> ERROR:  cannot update view "rental_summary"
> DETAIL:  Views that do not select from a single table or view are not automatically updatable.
> ```

### 2.2 WITH CHECK OPTION

6. 뷰 조건(`department = 'Sales'`)을 벗어나는 데이터가 뷰를 통해 들어오지 못하게 막습니다.

```sql
CREATE TABLE employee (
    emp_id SERIAL PRIMARY KEY, name TEXT, department TEXT, salary NUMERIC
);
INSERT INTO employee (name, department, salary) VALUES
 ('Alice', 'Sales', 5000), ('Bob', 'Sales', 7000),
 ('Charlie', 'HR', 6000), ('Diana', 'Sales', 8000);

CREATE VIEW sales_emp AS
SELECT * FROM employee WHERE department = 'Sales'
WITH CHECK OPTION;

INSERT INTO sales_emp (name, department, salary) VALUES ('Frank', 'HR', 5000);   -- 거부
```

> [!OUTPUT]
> ```
> ERROR:  new row violates check option for view "sales_emp"
> ```

7. 뷰 위에 뷰를 만들 때 `LOCAL`은 **현재 뷰의 조건만**, `CASCADED`(기본값)는 **아래 뷰의 조건까지 모두** 검사합니다.

```sql
CREATE VIEW high_paid_local AS
SELECT * FROM sales_emp WHERE salary >= 6000
WITH LOCAL CHECK OPTION;

CREATE VIEW high_paid_cascaded AS
SELECT * FROM sales_emp WHERE salary >= 6000
WITH CASCADED CHECK OPTION;

INSERT INTO high_paid_local    (name, department, salary) VALUES ('Eve',  'Sales', 7000);  -- 성공
INSERT INTO high_paid_cascaded (name, department, salary) VALUES ('Kate', 'Sales', 7000);  -- 성공
INSERT INTO high_paid_cascaded (name, department, salary) VALUES ('Leo',  'Sales', 3000);  -- 거부(salary)
SELECT * FROM employee ORDER BY emp_id;
```

> [!NOTE] 확인 기준
>
> Eve와 Kate는 들어가고 Leo는 `violates check option` 오류로 거부되어야 합니다. `sales_emp` 자체가 CHECK OPTION을 가지고 있으므로, 두 뷰 모두 `department`가 Sales가 아닌 행은 거부합니다.

✅ **태스크 완료**: 뷰를 통한 변경과 CHECK OPTION의 동작을 확인했습니다.

## 태스크 3: Pivot(행 → 열)

8. 매장별 활성·비활성 고객 수를 **한 행**에 표시합니다. `CASE`가 조건에 맞을 때만 1을 돌려주고 `COUNT`가 그 개수를 셉니다.

```sql
SELECT store_id,
       COUNT(CASE WHEN active = 1 THEN 1 END) AS active_customers,
       COUNT(CASE WHEN active = 0 THEN 1 END) AS inactive_customers
FROM customer
GROUP BY store_id
ORDER BY store_id;
```

> [!NOTE] 확인 기준
>
> 결과는 매장마다 한 행, 두 개의 열입니다. 두 열을 더하면 매장 1은 326명, 매장 2는 273명이고, 두 매장의 `inactive_customers` 합은 15명입니다. 교안의 `activebool` 열은 dvdrental에서 모든 행이 `true`라 비활성 고객을 구분하지 못하므로 정수 열 `active`를 씁니다. `SELECT activebool, active, count(*) FROM customer GROUP BY 1, 2;`로 직접 확인해 봅니다.

9. PostgreSQL은 같은 일을 `FILTER` 절로 더 짧게 쓸 수 있습니다. 매장별로 이름 첫 글자가 A~M인 고객과 N~Z인 고객 수를 나눕니다.

```sql
SELECT store_id,
       COUNT(*) FILTER (WHERE LEFT(first_name, 1) BETWEEN 'A' AND 'M') AS name_a_to_m,
       COUNT(*) FILTER (WHERE LEFT(first_name, 1) > 'M')               AS name_n_to_z
FROM customer
GROUP BY store_id;
```

✅ **태스크 완료**: CASE와 FILTER로 행을 열로 돌렸습니다.

## 태스크 4: 진료 통계 Pivot

10. `medical_claims`에서 진료과목별 연도별 환자 수를 열로 펼칩니다. 보고서에서 가장 흔히 쓰는 모양입니다.

```sql
SELECT 진료과목,
       SUM(환자수) FILTER (WHERE 진료년도 = 2021) AS y2021,
       SUM(환자수) FILTER (WHERE 진료년도 = 2022) AS y2022,
       SUM(환자수) FILTER (WHERE 진료년도 = 2023) AS y2023
FROM medical_claims
GROUP BY 진료과목
ORDER BY y2023 DESC NULLS LAST
LIMIT 10;
```

11. 이 결과를 뷰로 저장하면 다음 Unpivot 실습의 원본으로 쓸 수 있습니다.

```sql
CREATE VIEW dept_patients_pivot AS
SELECT 진료과목 AS dept,
       SUM(환자수) FILTER (WHERE 진료년도 = 2021) AS y2021,
       SUM(환자수) FILTER (WHERE 진료년도 = 2022) AS y2022,
       SUM(환자수) FILTER (WHERE 진료년도 = 2023) AS y2023
FROM medical_claims
GROUP BY 진료과목;
```

✅ **태스크 완료**: 연도를 열로 펼친 보고서를 만들었습니다.

## 태스크 5: Unpivot(열 → 행)

12. 열마다 SELECT를 하나씩 만들고 `UNION ALL`로 이어 붙이면 "속성–값" 쌍으로 풀립니다.

```sql
SELECT customer_id, 'first_name' AS field, first_name AS value FROM customer WHERE customer_id <= 2
UNION ALL
SELECT customer_id, 'last_name', last_name FROM customer WHERE customer_id <= 2
UNION ALL
SELECT customer_id, 'email', email FROM customer WHERE customer_id <= 2
ORDER BY customer_id, field;
```

13. 태스크 4의 Pivot 뷰를 다시 (과목, 연도, 환자 수) 형태로 되돌립니다. PostgreSQL에서는 `CROSS JOIN LATERAL (VALUES ...)`로 짧게 쓸 수도 있습니다.

```sql
SELECT p.dept, v.year, v.patients
FROM dept_patients_pivot p
CROSS JOIN LATERAL (VALUES (2021, p.y2021), (2022, p.y2022), (2023, p.y2023)) AS v(year, patients)
ORDER BY p.dept, v.year
LIMIT 9;
```

> [!NOTE] 확인 기준
>
> 진료과목 하나당 2021·2022·2023 세 행이 나오고, 각 값이 Pivot 표의 해당 칸과 같아야 합니다.

✅ **태스크 완료**: UNION ALL과 LATERAL로 열을 행으로 되돌렸습니다.

> [!TROUBLESHOOTING]
>
> | 증상 | 원인 | 확인·해결 |
> |---|---|---|
> | `cannot change name of view column` | `CREATE OR REPLACE VIEW`로 기존 열 이름·순서를 바꿈 | `DROP VIEW` 후 다시 생성(새 열은 맨 뒤에만 추가 가능) |
> | `cannot drop table ... because other objects depend on it` | 뷰가 참조하는 테이블 삭제 | 뷰를 먼저 지우거나 `DROP TABLE ... CASCADE` |
> | `relation "medical_claims" does not exist` | 5-2 차시 데이터 미적재 | `medical_claims_load.sql` 다시 실행 |
> | Pivot 결과 열이 모두 NULL | FILTER 조건 값 오타(연도를 문자열로 비교 등) | `진료년도`는 정수이므로 따옴표 없이 `= 2021` |

### 제출

| 항목 | 내용 |
|---|---|
| 뷰 | 카테고리별 대여 횟수와 매출을 보여 주는 `category_sales` 뷰 |
| Pivot | 등급(`rating`)별 영화 수를 G·PG·PG-13·R·NC-17 다섯 열로 펼친 한 행 |
| Unpivot | 위 Pivot 결과를 다시 (등급, 영화 수) 다섯 행으로 되돌리기 |

## 리소스 정리

> [!WARNING]
> 실습이 끝나면 **반드시** RDS 인스턴스를 중지합니다. 다음 주차에도 사용하므로 삭제하지 않습니다.

### 태스크 1: 실습 객체 삭제

1. 아래 SQL을 실행합니다.

```sql
DROP VIEW IF EXISTS action_movies, staff_summary, rental_summary, top_rented_movies,
    payment_summary, customer_view, high_paid_local, high_paid_cascaded, sales_emp, dept_patients_pivot;
DROP TABLE IF EXISTS cp_customer, employee;
-- medical_claims는 7-3 시계열 실습에서 다시 쓸 수 있으므로 남겨 둡니다
```

### 태스크 2: 인스턴스 중지

2. **RDS 콘솔 → 데이터베이스**에서 `cd-pg-1234`를 선택하고 [[작업]] → **일시적으로 중지**를 클릭합니다.
3. 상태가 **중지 중 → 중지됨**으로 바뀌는지 확인합니다.

✅ **리소스 정리 완료**: 실습 뷰와 테이블을 지우고 인스턴스를 중지했습니다.

## 💡 핵심 포인트 정리

🪟
**뷰는 저장된 SELECT**
보안·단순화·일관성을 위해 쓰고, 단순 뷰만 변경이 원본으로 전달됩니다.

🚧
**WITH CHECK OPTION**
뷰 조건을 벗어난 행이 뷰를 통해 들어오지 못하게 막습니다.

🔄
**Pivot은 CASE·FILTER, Unpivot은 UNION ALL**
보고서용 가로 모양과 분석용 세로 모양을 자유롭게 오갑니다.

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
| 태스크 1 | 셀 2: 뷰 생성(커서 실행)과 조회 | 코랩 → RDS |
| 태스크 2 | 셀 3: CHECK OPTION 확인(오류는 `try/except`로 출력) | 코랩 → RDS |
| 태스크 3~5 | 셀 4: Pivot·Unpivot 쿼리, 결과를 `DataFrame.pivot`과 비교 | 코랩 → RDS |
| 정리 | 셀 5: `DROP VIEW`, `DROP TABLE` | 코랩 → RDS |

> [!WARNING] 권한과 비용
>
> DB 암호는 코드에 쓰지 말고 **보안 비밀**에서 불러옵니다. 5432 포트를 `0.0.0.0/0`으로 열어 둔 채 두면 누구나 접속을 시도할 수 있으므로, 실습이 끝나면 인바운드 규칙을 **내 IP**로 되돌리고 인스턴스를 중지합니다.
