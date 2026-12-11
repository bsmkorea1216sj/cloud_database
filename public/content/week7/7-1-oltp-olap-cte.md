---
title: 'OLTP와 OLAP, CTE'
week: 7
session: 1
awsServices:
  - Amazon RDS for PostgreSQL
learningObjectives:
  - OLTP와 OLAP의 목적·스키마·쿼리 특징을 비교해 설명할 수 있습니다.
  - dvdrental로 rental을 사실 테이블로 하는 스타 스키마를 만들 수 있습니다.
  - WITH 절(CTE)과 재귀 CTE로 복잡한 조회를 단계별로 작성할 수 있습니다.
---

> [!TIP]
> 지금까지 다룬 dvdrental은 대여·결제를 빠르게 기록하는 **OLTP** 구조입니다. 매출 추세처럼 과거 데이터를 크게 모아 분석할 때는 **OLAP** 구조가 유리합니다. 이 차시에서는 두 환경의 차이를 정리하고 dvdrental로 간단한 스타 스키마를 만든 뒤, 분석 SQL을 읽기 쉽게 나누는 **CTE(Common Table Expression)**를 익힙니다.

> [!DOWNLOAD]
> 사전 준비: RDS 인스턴스 `cd-pg-1234`와 `dvdrental`. 태스크 3의 UPDATE·DELETE는 복사본 `cp_customer`에서 합니다.

> [!CONCEPT] OLTP와 OLAP
>
> | 구분 | OLTP (Online Transaction Processing) | OLAP (Online Analytical Processing) |
> |---|---|---|
> | 목적 | 실시간 거래 처리와 데이터 무결성 | 대량 데이터 집계·분석, 의사결정 지원 |
> | 스키마 | 정규화(제3정규형), 작은 테이블 여러 개 | 비정규화, 스타·눈송이 스키마 |
> | 데이터 | 현재의 상세 운영 데이터 | 과거부터 쌓인 집계·다차원 데이터 |
> | 쿼리 | 짧은 INSERT·UPDATE·DELETE, 단건 조회 | 복잡한 SELECT와 GROUP BY |
> | 응답 시간 | 밀리초 | 초~분 |
> | 예 | POS, 온라인 뱅킹, `INSERT INTO rental ...` | 데이터 웨어하우스, BI 대시보드, "지난 6개월 월별 매출" |
>
> 운영 시스템(OLTP)의 데이터를 **ETL**(추출·변환·적재)로 **데이터 웨어하우스**에 모으고, 부서별 **데이터 마트**로 나눠 분석하는 것이 전형적인 구조입니다. 14주차에서 AWS의 Redshift 등으로 다시 다룹니다.

> [!ARCHITECTURE] 실습 아키텍처 다이어그램 - SQL 실습 환경
>
> ```
> [내 PC: pgAdmin 4 Query Tool] --TCP 5432--> [RDS PostgreSQL cd-pg-1234] --> dvdrental
> ```

## 실습 시작 전 · 계정과 콘솔 준비

교안 `07-1_oltp_olap_CTE`를 보면서 진행합니다.

1. [AWS Management Console](https://console.aws.amazon.com/)에 로그인하고 리전이 **아시아 태평양(서울) ap-northeast-2**인지 확인합니다.
2. **RDS → 데이터베이스**에서 2-2에서 만든 `cd-pg-1234`의 상태를 확인합니다. **중지됨**이면 [[작업]] → **시작**을 클릭하고 **사용 가능**이 될 때까지 3~5분 기다립니다.
3. pgAdmin 4를 실행하고 `postgresqlLab` → **Databases → dvdrental**을 선택한 뒤 **Tools → Query Tool**을 엽니다.
4. Query Tool 탭 제목이 `dvdrental/postgres@postgresqlLab`인지 확인합니다. 접속이 안 되면 IP가 바뀐 경우가 많으므로 2-2 태스크 2의 28번 단계로 보안 그룹에 **내 IP**를 다시 추가합니다.

> [!NOTE] SQL 실행 방법
>
> Query Tool에서 여러 SQL을 적어 두고 실행할 문장만 드래그해 선택한 뒤 [[F5]]를 누르면 선택한 부분만 실행됩니다. 결과는 아래 **Data Output** 탭에 나옵니다.

## 태스크 1: dvdrental로 스타 스키마 만들기

> [!CONCEPT] 스타 스키마란?
>
> 가운데에 측정값(금액, 건수)을 담은 **사실(fact) 테이블**을 두고, 주변에 분석 기준(고객, 영화, 매장, 날짜)을 담은 **차원(dimension) 테이블**을 별 모양으로 연결한 구조입니다. 차원 테이블을 다시 정규화해 가지를 친 것이 눈송이(snowflake) 스키마입니다. JOIN 수가 줄어 집계 쿼리가 단순하고 빨라집니다.

1. 대여·결제·고객·재고 정보를 합쳐 사실 테이블 `fact_rental`을 만듭니다.

```sql
CREATE TABLE fact_rental AS
SELECT r.rental_id, r.rental_date, r.return_date, p.payment_date,
       p.amount AS payment_amount,
       r.customer_id, c.store_id, r.staff_id, i.film_id
FROM rental r
JOIN payment   p ON r.rental_id    = p.rental_id
JOIN customer  c ON r.customer_id  = c.customer_id
JOIN inventory i ON r.inventory_id = i.inventory_id;

SELECT count(*) FROM fact_rental;
```

> [!NOTE] 확인 기준
>
> 결제 한 건은 대여 한 건에 연결되므로 행 수는 `payment`의 행 수(14596)와 거의 같습니다. 나온 값을 기록합니다.

2. 영화 차원 `dim_film`을 만들고, 사실 테이블과 한 번만 JOIN해 카테고리별 매출을 구합니다.

```sql
CREATE TABLE dim_film AS
SELECT f.film_id, f.title, f.rating, f.length, c.name AS category
FROM film f
JOIN film_category fc ON f.film_id = fc.film_id
JOIN category c       ON fc.category_id = c.category_id;

SELECT d.category, count(*) AS rentals, sum(f.payment_amount) AS sales
FROM fact_rental f
JOIN dim_film d ON f.film_id = d.film_id
GROUP BY d.category
ORDER BY sales DESC;
```

> [!NOTE] 확인 기준
>
> 정규화된 원본으로 같은 결과를 내려면 `payment → rental → inventory → film → film_category → category` 5번의 JOIN이 필요합니다. 스타 스키마에서는 1번이면 됩니다. 16개 카테고리가 나오고 `sales` 합계는 `payment` 전체 합(61312.04)과 같거나 거의 같습니다.

✅ **태스크 완료**: 사실 테이블과 차원 테이블로 스타 스키마를 만들고 집계했습니다.

## 태스크 2: CTE 기본

> [!CONCEPT] CTE는 왜 쓸까?
>
> `WITH 이름 AS (SELECT ...)`로 임시 결과에 이름을 붙이고 본문에서 테이블처럼 씁니다. 서브쿼리를 위에서 아래로 읽히게 펼쳐 **가독성**이 좋아지고, 한 CTE를 여러 번 참조할 수 있어 **중복이 줄고**, `RECURSIVE`로 **계층 구조**를 다룰 수 있습니다. PostgreSQL 12부터는 한 번만 참조되는 CTE를 일반 서브쿼리처럼 최적화하므로 성능 차이도 거의 없습니다.

3. 고객과 주소를 묶은 CTE에서 California 지역 고객을 고릅니다.

```sql
WITH customer_info AS (
    SELECT c.customer_id, c.first_name, c.last_name, a.address, a.district
    FROM customer c
    JOIN address a ON c.address_id = a.address_id
)
SELECT * FROM customer_info
WHERE district = 'California';
```

4. 카테고리별 영화 수와, 결제 총액 상위 5명 고객을 CTE로 구합니다.

```sql
WITH category_counts AS (
    SELECT c.name AS category, COUNT(*) AS film_count
    FROM film_category fc
    JOIN category c ON fc.category_id = c.category_id
    GROUP BY c.name
)
SELECT * FROM category_counts
ORDER BY film_count DESC;

WITH customer_payments AS (
    SELECT customer_id, SUM(amount) AS total_payment
    FROM payment
    GROUP BY customer_id
)
SELECT cp.customer_id, c.first_name, c.last_name, cp.total_payment
FROM customer_payments cp
JOIN customer c ON cp.customer_id = c.customer_id
ORDER BY cp.total_payment DESC
LIMIT 5;
```

> [!NOTE] 확인 기준
>
> 첫 번째 결과는 16행이고 합계가 1000(영화 수)입니다. 두 번째 결과의 1위 고객 이름과 금액을 기록합니다.

5. CTE 여러 개를 쉼표로 이어 대여 횟수 상위 10편을 구합니다.

```sql
WITH film_rentals AS (
    SELECT i.film_id, COUNT(*) AS rental_count
    FROM inventory i
    JOIN rental r ON i.inventory_id = r.inventory_id
    GROUP BY i.film_id
),
film_info AS (
    SELECT film_id, title, length FROM film
)
SELECT fi.title, fr.rental_count, fi.length
FROM film_rentals fr
JOIN film_info fi ON fr.film_id = fi.film_id
ORDER BY fr.rental_count DESC
LIMIT 10;
```

✅ **태스크 완료**: 단일·다중 CTE로 조회를 단계별로 나눴습니다.

## 태스크 3: 재귀 CTE와 데이터 변경 CTE

### 3.1 재귀 CTE로 날짜 달력 만들기

6. 대여가 없는 날도 0건으로 보이도록, 첫 대여일부터 마지막 대여일까지 하루씩 늘려 가는 달력을 만들고 대여 건수를 붙입니다.

```sql
WITH RECURSIVE rental_dates AS (
    SELECT TIMESTAMP '2005-05-24' AS rental_day                 -- 시작(anchor)
    UNION ALL
    SELECT rental_day + INTERVAL '1 day'                        -- 반복(recursive)
    FROM rental_dates
    WHERE rental_day + INTERVAL '1 day' <= (SELECT MAX(rental_date) FROM rental)   -- 종료 조건
)
SELECT DATE(rd.rental_day) AS rental_day, COUNT(r.rental_id) AS daily_rentals
FROM rental_dates rd
LEFT JOIN rental r ON DATE(r.rental_date) = DATE(rd.rental_day)
GROUP BY DATE(rd.rental_day)
ORDER BY rental_day;
```

> [!NOTE] 확인 기준
>
> 첫 행은 `2005-05-24`이고, 2005년 9월~2006년 1월처럼 대여가 없던 날이 `0`으로 채워져 나옵니다. `LEFT JOIN` 대신 `JOIN`을 쓰면 0인 날이 사라지는 것도 확인합니다.

### 3.2 재귀 CTE의 무한 반복 주의

> [!WARNING] 종료 조건이 없으면 끝나지 않습니다
>
> 교안의 "국가 → 도시 트리" 예제는 `country_id`(1~109)와 `city_id`(1~600)의 번호 범위가 겹쳐서, 도시가 다시 도시의 부모로 연결되며 **계속 반복**합니다. 아래처럼 **단계(level)**를 두고 국가 단계에서만 한 번 내려가도록 제한합니다. 실수로 무한 반복 쿼리를 실행했다면 pgAdmin 툴바의 **Cancel query**(■) 버튼으로 중지합니다.

7. 단계 제한을 둔 국가 → 도시 트리입니다.

```sql
WITH RECURSIVE location_tree AS (
    SELECT country_id AS id, country AS name, NULL::int AS parent, 1 AS level
    FROM country
    UNION ALL
    SELECT c.city_id, c.city, c.country_id, lt.level + 1
    FROM city c
    JOIN location_tree lt ON c.country_id = lt.id
    WHERE lt.level = 1                       -- 국가 단계에서만 한 번 내려감
)
SELECT level, count(*) FROM location_tree GROUP BY level ORDER BY level;
```

> [!OUTPUT]
> ```
>  level | count
> -------+-------
>      1 |   109
>      2 |   600
> ```

### 3.3 CTE와 UPDATE·INSERT·DELETE

8. CTE는 데이터 변경 문장과도 함께 씁니다. 복사본을 만들고, 데이터의 **마지막 결제일 기준** 3개월 동안 결제가 없는 고객을 비활성으로 바꿉니다.

```sql
DROP TABLE IF EXISTS cp_customer;
CREATE TABLE cp_customer AS SELECT * FROM customer;

WITH last_pay AS (
    SELECT customer_id, MAX(payment_date) AS last_payment
    FROM payment
    GROUP BY customer_id
),
inactive_customers AS (
    SELECT customer_id FROM last_pay
    WHERE last_payment < (SELECT MAX(payment_date) FROM payment) - INTERVAL '3 months'
)
UPDATE cp_customer
SET active = 0
WHERE customer_id IN (SELECT customer_id FROM inactive_customers);
```

> [!CONCEPT] 왜 CURRENT_DATE를 쓰지 않을까?
>
> 교안 예제처럼 `CURRENT_DATE - INTERVAL '1 year'`를 쓰면 dvdrental의 결제는 모두 2007년이라 **전원이 대상**이 됩니다. 과거 데이터로 실습할 때는 데이터 안의 최댓값을 기준일로 잡습니다. Messages 탭의 `UPDATE n`에서 n을 기록합니다.

9. 대여 30건 이상 고객을 VIP 테이블에 넣습니다.

```sql
CREATE TABLE vip_customer (customer_id INT PRIMARY KEY, level TEXT);

WITH vip_candidates AS (
    SELECT customer_id
    FROM rental
    GROUP BY customer_id
    HAVING COUNT(*) >= 30
)
INSERT INTO vip_customer (customer_id, level)
SELECT customer_id, 'Gold' FROM vip_candidates;

SELECT count(*) FROM vip_customer;
```

✅ **태스크 완료**: 재귀 CTE로 달력과 트리를 만들고, CTE로 데이터를 변경했습니다.

> [!CONCEPT] JOIN과 CTE의 관계
>
> 둘 다 여러 데이터를 결합해 결과를 만듭니다. CTE는 JOIN을 대신하는 것이 아니라 JOIN·집계를 **블록 단위로 나눠 이름을 붙이는 방법**입니다. 실행 계획은 대부분 같으므로, 읽고 고치기 쉬운 쪽을 고르면 됩니다.

> [!TROUBLESHOOTING]
>
> | 증상 | 원인 | 확인·해결 |
> |---|---|---|
> | 쿼리가 끝나지 않음 | 재귀 CTE 종료 조건 없음 | **Cancel query** 후 `WHERE level < n` 같은 제한 추가 |
> | `recursive query "..." column 1 has type timestamp ... in non-recursive term but type ... overall` | 시작 행과 반복 행의 자료형 불일치 | 시작 값을 `TIMESTAMP '2005-05-24'`처럼 명시적으로 형 변환 |
> | `relation "fact_rental" already exists` | 다시 실행 | `DROP TABLE IF EXISTS fact_rental;` |
> | `WITH` 뒤 `SELECT`에서 문법 오류 | CTE 사이 쉼표 누락 또는 마지막 CTE 뒤 쉼표 | `),` 와 `)` 위치 확인 |

### 제출

| 항목 | 내용 |
|---|---|
| 스타 스키마 | 카테고리별 매출 상위 3개 결과 |
| 재귀 CTE | 3.1 달력에서 `daily_rentals`가 가장 많은 날짜와 건수 |
| CTE 변경 | 8번 `UPDATE n`과 9번 VIP 고객 수 |

## 리소스 정리

> [!WARNING]
> 실습이 끝나면 **반드시** RDS 인스턴스를 중지합니다. 다음 주차에도 사용하므로 삭제하지 않습니다.

### 태스크 1: 실습 객체 삭제

1. 아래 SQL을 실행합니다.

```sql
DROP TABLE IF EXISTS vip_customer, cp_customer;
-- fact_rental, dim_film은 7-3 시계열 실습에서도 쓸 수 있으므로 남겨 둡니다
```

### 태스크 2: 인스턴스 중지

2. **RDS 콘솔 → 데이터베이스**에서 `cd-pg-1234`를 선택하고 [[작업]] → **일시적으로 중지**를 클릭합니다.
3. 상태가 **중지 중 → 중지됨**으로 바뀌는지 확인합니다.

✅ **리소스 정리 완료**: 실습 테이블을 지우고 인스턴스를 중지했습니다.

## 💡 핵심 포인트 정리

⚡
**OLTP는 기록, OLAP는 분석**
정규화된 운영 DB와 비정규화된 분석 DB는 목적이 달라 구조도 다릅니다.

⭐
**스타 스키마**
사실 테이블 하나와 차원 테이블들로 JOIN을 줄여 집계를 빠르고 단순하게 합니다.

🧱
**CTE = 이름 붙인 서브쿼리**
`WITH`로 단계를 나누고, `RECURSIVE`에는 반드시 종료 조건을 둡니다.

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
| 태스크 1 | 셀 2: 스타 스키마 생성(커서 실행) 후 카테고리별 매출을 `q()`로 조회·막대그래프 | 코랩 → RDS |
| 태스크 2 | 셀 3: CTE 쿼리를 `q()`로 실행 | 코랩 → RDS |
| 태스크 3 | 셀 4: 재귀 CTE 달력 결과를 `plot()`으로 일별 그래프, 변경 CTE 실행 | 코랩 → RDS |
| 정리 | 셀 5: `DROP TABLE` | 코랩 → RDS |

> [!WARNING] 권한과 비용
>
> DB 암호는 코드에 쓰지 말고 **보안 비밀**에서 불러옵니다. 5432 포트를 `0.0.0.0/0`으로 열어 둔 채 두면 누구나 접속을 시도할 수 있으므로, 실습이 끝나면 인바운드 규칙을 **내 IP**로 되돌리고 인스턴스를 중지합니다.
