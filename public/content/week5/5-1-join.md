---
title: '테이블의 확장: JOIN'
week: 5
session: 1
awsServices:
  - Amazon RDS for PostgreSQL
learningObjectives:
  - JOIN의 종류와 특징을 설명할 수 있습니다.
  - dvdrental 테이블을 JOIN 종류별로 결합하고 결과를 비교할 수 있습니다.
  - 여러 테이블을 연결한 조회 SQL을 작성할 수 있습니다.
---

> [!TIP]
> 관계형 데이터베이스는 데이터를 여러 테이블로 나누어 저장하므로, 쓸모 있는 정보를 얻으려면 다시 **연결(JOIN)**해야 합니다. 이 실습에서는 INNER·OUTER·CROSS JOIN의 결과 차이를 dvdrental로 확인하고, 4개 이상의 테이블을 차례로 연결하는 방법과 ANSI 표준 JOIN 문법을 써야 하는 이유를 익힙니다.

> [!DOWNLOAD]
> 사전 준비: RDS 인스턴스 `cd-pg-1234`와 `dvdrental`. 태스크 4에서 연습용 `t_week`, `t_day` 테이블을 만듭니다.

> [!CONCEPT] JOIN의 종류(벤 다이어그램으로 보기)
>
> | JOIN | 결과 | 벤 다이어그램 |
> |---|---|---|
> | `INNER JOIN` | 양쪽에 **모두** 짝이 있는 행만 | A ∩ B |
> | `LEFT [OUTER] JOIN` | 왼쪽 전부 + 오른쪽은 짝이 있으면 값, 없으면 NULL | A 전체 |
> | `RIGHT [OUTER] JOIN` | 오른쪽 전부 + 왼쪽 짝 | B 전체 |
> | `FULL [OUTER] JOIN` | 양쪽 전부, 짝이 없는 쪽은 NULL | A ∪ B |
> | `CROSS JOIN` | 모든 조합(카티션 곱), 조건 없음 | A × B |
>
> 연결 조건은 `ON a.열 = b.열`로 쓰고, 두 테이블의 열 이름이 같으면 `USING (열)`로 줄일 수 있습니다.

> [!ARCHITECTURE] 실습 아키텍처 다이어그램 - SQL 실습 환경
>
> ```
> [내 PC: pgAdmin 4 Query Tool] --TCP 5432--> [RDS PostgreSQL cd-pg-1234] --> dvdrental
> ```

## 실습 시작 전 · 계정과 콘솔 준비

교안 `05-1_테이블의 확장_Join(sjk_26)`를 보면서 진행합니다.

1. [AWS Management Console](https://console.aws.amazon.com/)에 로그인하고 리전이 **아시아 태평양(서울) ap-northeast-2**인지 확인합니다.
2. **RDS → 데이터베이스**에서 2-2에서 만든 `cd-pg-1234`의 상태를 확인합니다. **중지됨**이면 [[작업]] → **시작**을 클릭하고 **사용 가능**이 될 때까지 3~5분 기다립니다.
3. pgAdmin 4를 실행하고 `postgresqlLab` → **Databases → dvdrental**을 선택한 뒤 **Tools → Query Tool**을 엽니다.
4. Query Tool 탭 제목이 `dvdrental/postgres@postgresqlLab`인지 확인합니다. 접속이 안 되면 IP가 바뀐 경우가 많으므로 2-2 태스크 2의 28번 단계로 보안 그룹에 **내 IP**를 다시 추가합니다.

> [!NOTE] SQL 실행 방법
>
> Query Tool에서 여러 SQL을 적어 두고 실행할 문장만 드래그해 선택한 뒤 [[F5]]를 누르면 선택한 부분만 실행됩니다. 결과는 아래 **Data Output** 탭에 나옵니다.

## 태스크 1: ANSI JOIN 문법과 INNER JOIN

### 1.1 두 가지 표기법

1. 같은 결과를 내는 두 쿼리를 실행합니다. 위는 **ANSI(SQL-92) 표준 JOIN**, 아래는 예전 방식(FROM 절 쉼표 + WHERE)입니다.

```sql
-- ANSI JOIN: 결합 조건(ON)과 필터 조건(WHERE)이 분리됨
SELECT c.customer_id, c.first_name, r.rental_id, r.rental_date
FROM customer c
INNER JOIN rental r ON c.customer_id = r.customer_id    -- 테이블 결합 조건
WHERE r.rental_id BETWEEN 1 AND 10;                     -- 데이터 필터링 조건

-- 예전 방식
SELECT c.customer_id, c.first_name, r.rental_id, r.rental_date
FROM customer c, rental r
WHERE c.customer_id = r.customer_id
  AND r.rental_id BETWEEN 1 AND 10;
```

> [!CONCEPT] 왜 ANSI JOIN을 쓸까?
>
> 예전 방식은 테이블이 늘어나면 WHERE 절에 결합 조건과 필터 조건이 뒤섞이고, 결합 조건 하나를 빠뜨려도 **오류 없이 카티션 곱**이 만들어져 수백만 행이 쏟아질 수 있습니다. ANSI JOIN은 `ON`을 빠뜨리면 문법 오류가 나므로 이런 실수를 원천 차단하고, 결합과 필터가 분리되어 읽기 쉽습니다.

### 1.2 INNER JOIN 활용

2. 아직 반납하지 않은 대여 내역을 고객 이름과 함께 봅니다.

```sql
SELECT c.customer_id, c.first_name, c.last_name, r.rental_date
FROM customer c
INNER JOIN rental r ON c.customer_id = r.customer_id
WHERE r.return_date IS NULL
ORDER BY r.rental_date
LIMIT 5;
```

3. N:M 관계는 연결 테이블을 거쳐 JOIN합니다. 배우가 출연한 영화를 봅니다. `INNER`는 생략할 수 있습니다.

```sql
SELECT a.first_name, a.last_name, f.title, f.rating
FROM actor a
JOIN film_actor fa ON a.actor_id = fa.actor_id
JOIN film f        ON fa.film_id = f.film_id
WHERE a.actor_id = 1;
```

> [!NOTE] 확인 기준
>
> 3번 결과는 배우 Penelope Guiness가 출연한 영화 목록(19편)입니다. `film_actor` 없이 `actor`와 `film`을 바로 연결할 공통 열은 없습니다.

✅ **태스크 완료**: ANSI JOIN 문법으로 INNER JOIN을 작성했습니다.

## 태스크 2: OUTER JOIN

### 2.1 LEFT JOIN과 짝 없는 행 찾기

4. 모든 카테고리를 기준으로 영화를 붙입니다. 영화가 없는 카테고리가 있다면 `film_id`가 NULL로 나옵니다.

```sql
SELECT cat.name, COUNT(fc.film_id) AS film_count
FROM category cat
LEFT OUTER JOIN film_category fc ON cat.category_id = fc.category_id
GROUP BY cat.name
ORDER BY film_count;
```

5. LEFT JOIN 뒤에 `WHERE 오른쪽.키 IS NULL`을 붙이면 **짝이 없는 행만** 남습니다. 사용되지 않는 언어를 찾습니다.

```sql
SELECT l.language_id, l.name
FROM language l
LEFT JOIN film f ON l.language_id = f.language_id
WHERE f.film_id IS NULL;
```

> [!OUTPUT]
> ```
> language_id | name
> 2           | Italian
> 3           | Japanese
> 4           | Mandarin
> 5           | French
> 6           | German
> ```

> [!NOTE] 확인 기준
>
> dvdrental의 영화 1000편은 모두 English(`language_id = 1`)이므로 나머지 5개 언어가 "짝 없는 행"으로 나와야 합니다. 같은 질문을 INNER JOIN으로 쓰면 0건입니다.

### 2.2 RIGHT JOIN과 FULL JOIN

6. RIGHT JOIN은 LEFT JOIN의 테이블 순서를 바꾼 것과 같습니다.

```sql
SELECT f.language_id, l.*
FROM film f
RIGHT OUTER JOIN language l ON f.language_id = l.language_id
WHERE f.language_id IS NULL;
```

7. FULL JOIN으로 양쪽 모두에서 짝 없는 행을 봅니다. 재고가 없는 영화와 대여 기록이 없는 재고를 한 번에 찾습니다.

```sql
SELECT f.film_id, f.title, i.inventory_id
FROM film f
FULL OUTER JOIN inventory i ON f.film_id = i.film_id
WHERE f.film_id IS NULL OR i.inventory_id IS NULL
LIMIT 10;
```

✅ **태스크 완료**: OUTER JOIN으로 짝 없는 데이터를 찾았습니다.

## 태스크 3: 4개 이상 테이블 JOIN

8. 여러 테이블은 **두 개를 먼저 잇고, 그 결과에 다음 테이블을 하나씩** 잇습니다. 고객 → 대여 → 재고 → 영화 → 언어, 대여 → 직원 순서로 연결합니다.

```sql
SELECT c.first_name || ' ' || c.last_name AS customer,
       f.title, l.name AS language,
       s.first_name AS staff, r.rental_date
FROM customer c
JOIN rental r    ON c.customer_id = r.customer_id
JOIN inventory i ON r.inventory_id = i.inventory_id
JOIN film f      ON i.film_id = f.film_id
JOIN language l  ON f.language_id = l.language_id
JOIN staff s     ON r.staff_id = s.staff_id
ORDER BY r.rental_date DESC
LIMIT 5;
```

9. 2-3에서 본 뷰 `sales_by_store`와 같은 매장별 매출을 직접 만들어 봅니다.

```sql
SELECT ci.city || ', ' || co.country AS store, SUM(p.amount) AS total_sales
FROM payment p
JOIN rental r    ON p.rental_id = r.rental_id
JOIN inventory i ON r.inventory_id = i.inventory_id
JOIN store st    ON i.store_id = st.store_id
JOIN address a   ON st.address_id = a.address_id
JOIN city ci     ON a.city_id = ci.city_id
JOIN country co  ON ci.country_id = co.country_id
GROUP BY ci.city, co.country
ORDER BY total_sales DESC;
```

> [!NOTE] 확인 기준
>
> 결과가 2행이고 `SELECT * FROM sales_by_store;`의 매출과 같으면 됩니다.

✅ **태스크 완료**: 여러 테이블을 순서대로 연결해 보고서를 만들었습니다.

## 태스크 4: CROSS JOIN

10. 요일 × 시간대처럼 **모든 조합의 틀**이 필요할 때 CROSS JOIN을 씁니다.

```sql
CREATE TABLE t_week (week TEXT);
INSERT INTO t_week VALUES ('월'),('화'),('수'),('목'),('금');
CREATE TABLE t_day (period TEXT);
INSERT INTO t_day VALUES ('1교시'),('2교시'),('3교시');

SELECT w.week, d.period, '' AS contents
FROM t_week w CROSS JOIN t_day d
ORDER BY w.week, d.period;
```

11. dvdrental에서는 매장 × 카테고리 조합(2 × 16 = 32행)을 만들어 매출이 0인 조합까지 보여 주는 보고서 틀로 씁니다.

```sql
SELECT s.store_id, c.name AS category
FROM store s CROSS JOIN category c
ORDER BY s.store_id, c.name;
```

> [!WARNING]
> CROSS JOIN의 결과 행 수는 두 테이블 행 수의 곱입니다. `rental`(16,044행) × `payment`(14,596행)처럼 큰 테이블끼리 CROSS JOIN하면 2억 행이 넘어 DB가 멈출 수 있습니다.

✅ **태스크 완료**: CROSS JOIN으로 모든 조합을 만들었습니다.

> [!TROUBLESHOOTING]
>
> | 증상 | 원인 | 확인·해결 |
> |---|---|---|
> | `column reference "customer_id" is ambiguous` | 두 테이블에 같은 이름의 열 | `c.customer_id`처럼 테이블 별칭 붙이기 |
> | 결과 행 수가 예상보다 훨씬 많음 | 결합 조건 누락, 또는 1:N 관계로 행이 늘어남 | 각 JOIN의 `ON` 확인, 필요하면 `DISTINCT`나 `GROUP BY` |
> | LEFT JOIN인데 짝 없는 행이 사라짐 | 오른쪽 테이블 조건을 WHERE에 씀 | 오른쪽 테이블 조건은 `ON ... AND 조건`으로 옮기기 |
> | 쿼리가 끝나지 않음 | 큰 테이블의 CROSS JOIN | Query Tool의 ■(Cancel) 버튼으로 중지 |

### 제출

| 항목 | 내용 |
|---|---|
| SQL 1 | 카테고리별 대여 횟수 상위 5개(category → film_category → inventory → rental) |
| SQL 2 | 한 번도 대여되지 않은 영화 제목(LEFT JOIN + IS NULL) |
| SQL 3 | 고객 이름, 도시, 국가를 함께 보여 주는 고객 주소록 10건 |
| 서술 | ANSI JOIN이 휴먼 에러를 줄이는 이유를 카티션 곱과 연결해 설명 |

## 리소스 정리

> [!WARNING]
> 실습이 끝나면 **반드시** RDS 인스턴스를 중지합니다. 다음 주차에도 사용하므로 삭제하지 않습니다.

### 태스크 1: 실습 객체 삭제

1. 아래 SQL을 실행합니다.

```sql
DROP TABLE IF EXISTS t_week, t_day;
```

### 태스크 2: 인스턴스 중지

2. **RDS 콘솔 → 데이터베이스**에서 `cd-pg-1234`를 선택하고 [[작업]] → **일시적으로 중지**를 클릭합니다.
3. 상태가 **중지 중 → 중지됨**으로 바뀌는지 확인합니다.

✅ **리소스 정리 완료**: 연습 테이블을 지우고 인스턴스를 중지했습니다.

## 💡 핵심 포인트 정리

🔗
**INNER는 교집합, OUTER는 기준 테이블 전부**
짝 없는 행을 찾을 때는 LEFT JOIN + IS NULL 패턴을 씁니다.

🧭
**여러 테이블은 하나씩 연결**
업무 흐름(고객 → 대여 → 재고 → 영화)을 따라 ON 조건을 이어 갑니다.

🛡️
**ANSI JOIN으로 실수 차단**
결합 조건과 필터 조건을 나누어 카티션 곱 사고를 막습니다.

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
| 태스크 1~2 | 셀 2~3: INNER·OUTER JOIN 쿼리 | 코랩 → RDS |
| 태스크 3 | 셀 4: 다중 테이블 JOIN, `sales_by_store`와 비교 | 코랩 → RDS |
| 태스크 4 | 셀 5: `t_week`·`t_day` 생성과 CROSS JOIN | 코랩 → RDS |
| 정리 | 셀 6: `DROP TABLE t_week, t_day` | 코랩 → RDS |

> [!WARNING] 권한과 비용
>
> DB 암호는 코드에 쓰지 말고 **보안 비밀**에서 불러옵니다. 5432 포트를 `0.0.0.0/0`으로 열어 둔 채 두면 누구나 접속을 시도할 수 있으므로, 실습이 끝나면 인바운드 규칙을 **내 IP**로 되돌리고 인스턴스를 중지합니다.
