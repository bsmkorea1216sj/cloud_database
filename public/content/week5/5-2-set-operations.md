---
title: '집합 연산'
week: 5
session: 2
awsServices:
  - Amazon RDS for PostgreSQL
learningObjectives:
  - 집합 연산의 종류와 특징을 설명할 수 있습니다.
  - UNION과 UNION ALL의 차이를 결과로 확인할 수 있습니다.
  - INTERSECT와 EXCEPT로 공통·차이 데이터를 구할 수 있습니다.
---

> [!TIP]
> JOIN이 테이블을 **옆으로(열 방향)** 붙인다면, 집합 연산은 두 쿼리 결과를 **위아래로(행 방향)** 합치거나 비교합니다. 이 실습에서는 UNION·UNION ALL·INTERSECT·EXCEPT를 dvdrental과 연도별 진료 통계 데이터로 실습합니다.

> [!DOWNLOAD]
> - 사전 준비: RDS 인스턴스 `cd-pg-1234`와 `dvdrental`
> - `medical_claims_load.sql`: 건강보험심사평가원 진료과목별 상병 통계(2021~2023)를 `medical_claims` 테이블로 만드는 스크립트(수업 자료실 `클라우드데이터베이스 실습/5장`)

> [!CONCEPT] 집합 연산
>
> | 연산 | 결과 | 중복 |
> |---|---|---|
> | `UNION` | 합집합 | 제거 |
> | `UNION ALL` | 합집합 | 유지(정렬·중복 검사를 안 해 더 빠름) |
> | `INTERSECT` | 교집합 | 제거 |
> | `INTERSECT ALL` | 교집합 | 양쪽에 공통인 횟수만큼 유지 |
> | `EXCEPT` | 차집합(첫 쿼리 − 두 번째 쿼리) | 제거 |
>
> **규칙**: 두 쿼리의 **열 개수와 순서별 자료형이 같아야** 합니다. 결과의 열 이름은 첫 번째 쿼리를 따르고, `ORDER BY`는 맨 마지막에 한 번만 씁니다.

> [!ARCHITECTURE] 실습 아키텍처 다이어그램 - SQL 실습 환경
>
> ```
> [내 PC: pgAdmin 4 Query Tool] --TCP 5432--> [RDS PostgreSQL cd-pg-1234] --> dvdrental
> ```

## 실습 시작 전 · 계정과 콘솔 준비

교안 `05-2_집합연산_26`를 보면서 진행합니다.

1. [AWS Management Console](https://console.aws.amazon.com/)에 로그인하고 리전이 **아시아 태평양(서울) ap-northeast-2**인지 확인합니다.
2. **RDS → 데이터베이스**에서 2-2에서 만든 `cd-pg-1234`의 상태를 확인합니다. **중지됨**이면 [[작업]] → **시작**을 클릭하고 **사용 가능**이 될 때까지 3~5분 기다립니다.
3. pgAdmin 4를 실행하고 `postgresqlLab` → **Databases → dvdrental**을 선택한 뒤 **Tools → Query Tool**을 엽니다.
4. Query Tool 탭 제목이 `dvdrental/postgres@postgresqlLab`인지 확인합니다. 접속이 안 되면 IP가 바뀐 경우가 많으므로 2-2 태스크 2의 28번 단계로 보안 그룹에 **내 IP**를 다시 추가합니다.

> [!NOTE] SQL 실행 방법
>
> Query Tool에서 여러 SQL을 적어 두고 실행할 문장만 드래그해 선택한 뒤 [[F5]]를 누르면 선택한 부분만 실행됩니다. 결과는 아래 **Data Output** 탭에 나옵니다.

## 태스크 1: UNION과 UNION ALL

1. 고객 이름과 직원 이름을 한 목록으로 합칩니다. 출처를 구분하는 열을 붙이면 좋습니다.

```sql
SELECT first_name, last_name, 'customer' AS kind FROM customer WHERE first_name LIKE 'J%'
UNION
SELECT first_name, last_name, 'staff' FROM staff
ORDER BY first_name
LIMIT 10;
```

2. 중복 제거 여부를 건수로 비교합니다. 고객과 직원의 성(`last_name`)을 합칩니다.

```sql
SELECT COUNT(*) FROM (
    SELECT last_name FROM customer UNION SELECT last_name FROM actor
) t;

SELECT COUNT(*) FROM (
    SELECT last_name FROM customer UNION ALL SELECT last_name FROM actor
) t;
```

> [!NOTE] 확인 기준
>
> `UNION ALL`은 599 + 200 = **799**건이고, `UNION`은 그보다 적어야 합니다. 같은 성(예: Davis, Johnson)이 중복 제거되었기 때문입니다.

> [!CONCEPT] UNION ALL이 항상 좋을까?
>
> UNION ALL은 중복 검사를 하지 않아 빠르지만, 같은 데이터가 두 번 집계될 위험이 있습니다. **두 집합이 겹칠 수 없다고 확신할 때**(연도별 테이블처럼) UNION ALL을, 겹칠 수 있고 한 번만 세야 할 때 UNION을 씁니다.

✅ **태스크 완료**: UNION과 UNION ALL의 결과 차이를 확인했습니다.

## 태스크 2: 연도별 데이터를 UNION ALL로 합치기

3. `medical_claims_load.sql` 파일을 pgAdmin Query Tool에서 엽니다. **File → Open**(📂)으로 파일을 열고 [[F5]]로 전체를 실행합니다. 실행에 1~2분 걸립니다.

> [!OUTPUT]
> ```
> 진료년도 | 건수 | 총환자수 | 총급여비용
> 2021     | ...  | ...      | ...
> 2022     | ...  | ...      | ...
> 2023     | ...  | ...      | ...
> ```

4. 실제 현장에서는 연도별로 테이블이 나뉘어 있는 경우가 많습니다. 연도별 뷰를 만들어 그 상황을 흉내 냅니다.

```sql
CREATE VIEW stats_2021 AS SELECT 진료년도 AS year, 진료과목 AS dept_name, 주상병코드 AS disease_code, 환자수 AS patient_count FROM medical_claims WHERE 진료년도 = 2021;
CREATE VIEW stats_2022 AS SELECT 진료년도, 진료과목, 주상병코드, 환자수 FROM medical_claims WHERE 진료년도 = 2022;
CREATE VIEW stats_2023 AS SELECT 진료년도, 진료과목, 주상병코드, 환자수 FROM medical_claims WHERE 진료년도 = 2023;
```

5. 세 연도를 UNION ALL로 이어 붙인 뒤 진료과목별 3년 누적 환자 수를 구합니다. 첫 쿼리의 열 이름(`dept_name`, `patient_count`)이 결과 열 이름이 됩니다.

```sql
SELECT dept_name, SUM(patient_count) AS total_patients
FROM (
    SELECT dept_name, patient_count FROM stats_2021
    UNION ALL
    SELECT 진료과목, 환자수 FROM stats_2022
    UNION ALL
    SELECT 진료과목, 환자수 FROM stats_2023
) t
GROUP BY dept_name
ORDER BY total_patients DESC
LIMIT 10;
```

> [!IMPORTANT]
> 여기서 UNION을 쓰면 연도가 다른데도 진료과목·환자수가 우연히 같은 행이 하나로 합쳐져 **합계가 줄어듭니다**. 겹칠 수 없는 연도별 데이터는 반드시 UNION ALL로 합칩니다.

✅ **태스크 완료**: 연도별로 나뉜 데이터를 UNION ALL로 통합해 집계했습니다.

## 태스크 3: INTERSECT

6. 대여 횟수 상위 10명 중, 2005-08-02 이전에도 대여한 적이 있는 고객을 찾습니다. `ORDER BY ... LIMIT`이 있는 쿼리는 괄호로 감싸야 집합 연산에 쓸 수 있습니다.

```sql
(SELECT customer_id
 FROM rental
 GROUP BY customer_id
 ORDER BY COUNT(rental_id) DESC
 LIMIT 10)
INTERSECT
SELECT customer_id
FROM rental
WHERE rental_date <= DATE '2005-09-01' - INTERVAL '30 days';
```

7. Action과 Comedy를 **모두** 빌린 고객을 찾습니다.

```sql
SELECT DISTINCT r.customer_id
FROM rental r
JOIN inventory i      ON r.inventory_id = i.inventory_id
JOIN film_category fc ON i.film_id = fc.film_id
JOIN category cat     ON fc.category_id = cat.category_id
WHERE cat.name = 'Action'
INTERSECT
SELECT DISTINCT r.customer_id
FROM rental r
JOIN inventory i      ON r.inventory_id = i.inventory_id
JOIN film_category fc ON i.film_id = fc.film_id
JOIN category cat     ON fc.category_id = cat.category_id
WHERE cat.name = 'Comedy';
```

8. 같은 질문을 `GROUP BY ... HAVING`으로도 풀 수 있습니다. 결과 건수가 같은지 비교합니다.

```sql
SELECT r.customer_id
FROM rental r
JOIN inventory i      ON r.inventory_id = i.inventory_id
JOIN film_category fc ON i.film_id = fc.film_id
JOIN category cat     ON fc.category_id = cat.category_id
WHERE cat.name IN ('Action', 'Comedy')
GROUP BY r.customer_id
HAVING COUNT(DISTINCT cat.name) = 2;
```

9. `INTERSECT ALL`은 중복을 공통 횟수만큼 남깁니다.

```sql
SELECT x FROM (VALUES (1),(1),(1),(2)) a(x)
INTERSECT ALL
SELECT x FROM (VALUES (1),(1),(3)) b(x);    -- 1, 1
```

✅ **태스크 완료**: 두 조건을 모두 만족하는 데이터를 교집합으로 구했습니다.

## 태스크 4: EXCEPT

10. Action은 빌렸지만 Comedy는 한 번도 빌리지 않은 고객을 찾습니다. 순서를 바꾸면 결과가 달라집니다.

```sql
SELECT r.customer_id
FROM rental r
JOIN inventory i      ON r.inventory_id = i.inventory_id
JOIN film_category fc ON i.film_id = fc.film_id
JOIN category cat     ON fc.category_id = cat.category_id
WHERE cat.name = 'Action'
EXCEPT
SELECT r.customer_id
FROM rental r
JOIN inventory i      ON r.inventory_id = i.inventory_id
JOIN film_category fc ON i.film_id = fc.film_id
JOIN category cat     ON fc.category_id = cat.category_id
WHERE cat.name = 'Comedy';
```

11. 2021년에는 있었지만 2023년에는 없는 (진료과목, 상병코드) 조합을 찾습니다.

```sql
SELECT 진료과목, 주상병코드 FROM medical_claims WHERE 진료년도 = 2021
EXCEPT
SELECT 진료과목, 주상병코드 FROM medical_claims WHERE 진료년도 = 2023
ORDER BY 1, 2
LIMIT 10;
```

✅ **태스크 완료**: 차집합으로 한쪽에만 있는 데이터를 찾았습니다.

> [!TROUBLESHOOTING]
>
> | 증상 | 원인 | 확인·해결 |
> |---|---|---|
> | `each UNION query must have the same number of columns` | 열 개수가 다름 | 양쪽 SELECT 목록 개수 맞추기(없는 열은 `NULL AS 열`) |
> | `UNION types integer and text cannot be matched` | 같은 위치 열의 자료형이 다름 | `::text` 등으로 형 변환 |
> | `syntax error at or near "INTERSECT"` | `ORDER BY`·`LIMIT`이 있는 쿼리를 괄호 없이 연결 | 해당 쿼리를 `( )`로 감싸기 |
> | 한글 열 이름 오류 | 따옴표나 공백 차이 | `medical_claims_load.sql`의 열 이름(`진료년도`, `진료과목`)을 그대로 복사 |

### 제출

| 항목 | 내용 |
|---|---|
| SQL 1 | 2022년과 2023년에 모두 등장한 상병코드 수(INTERSECT) |
| SQL 2 | Horror는 빌렸지만 Children은 빌리지 않은 고객 수(EXCEPT) |
| 서술 | 태스크 2에서 UNION 대신 UNION ALL을 써야 하는 이유 |

## 리소스 정리

> [!WARNING]
> 실습이 끝나면 **반드시** RDS 인스턴스를 중지합니다. 다음 주차에도 사용하므로 삭제하지 않습니다.

### 태스크 1: 실습 객체 삭제

1. 아래 SQL을 실행합니다.

```sql
DROP VIEW IF EXISTS stats_2021, stats_2022, stats_2023;
-- medical_claims는 5-3 차시에서 다시 쓰므로 남겨 둡니다
```

### 태스크 2: 인스턴스 중지

2. **RDS 콘솔 → 데이터베이스**에서 `cd-pg-1234`를 선택하고 [[작업]] → **일시적으로 중지**를 클릭합니다.
3. 상태가 **중지 중 → 중지됨**으로 바뀌는지 확인합니다.

✅ **리소스 정리 완료**: 연습 뷰을 지우고 인스턴스를 중지했습니다.

## 💡 핵심 포인트 정리

➕
**JOIN은 옆으로, 집합 연산은 위아래로**
열 개수와 자료형이 같은 두 결과를 합치거나 비교합니다.

📚
**겹칠 수 없으면 UNION ALL**
연도별 데이터처럼 서로 다른 집합은 중복 검사 없이 빠르게 합칩니다.

🎯
**INTERSECT는 둘 다, EXCEPT는 한쪽만**
"A와 B 모두", "A이지만 B는 아님" 질문을 짧게 풉니다.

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
| 태스크 1 | 셀 2: UNION·UNION ALL 건수 비교 | 코랩 → RDS |
| 태스크 2 | 셀 3: `medical_claims_load.sql`을 업로드해 `cursor.execute(open(...).read())`로 실행, 셀 4: 연도별 뷰와 UNION ALL 집계 | 코랩 → RDS |
| 태스크 3~4 | 셀 5: INTERSECT·EXCEPT | 코랩 → RDS |
| 정리 | 셀 6: `DROP VIEW stats_...` | 코랩 → RDS |

> [!WARNING] 권한과 비용
>
> DB 암호는 코드에 쓰지 말고 **보안 비밀**에서 불러옵니다. 5432 포트를 `0.0.0.0/0`으로 열어 둔 채 두면 누구나 접속을 시도할 수 있으므로, 실습이 끝나면 인바운드 규칙을 **내 IP**로 되돌리고 인스턴스를 중지합니다.
