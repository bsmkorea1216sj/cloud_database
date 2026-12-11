---
title: '집계 함수와 NULL'
week: 3
session: 3
awsServices:
  - Amazon RDS for PostgreSQL
learningObjectives:
  - 주요 집계 함수의 정의와 활용법을 설명할 수 있습니다.
  - GROUP BY와 HAVING으로 그룹별 집계를 할 수 있습니다.
  - NULL이 생기는 이유와 집계 시 동작을 이해합니다.
---

> [!TIP]
> 이 실습에서는 여러 행을 하나의 값으로 요약하는 **집계 함수(Aggregate Function)**로 dvdrental의 매출·고객 통계를 구합니다. 그룹별 집계(`GROUP BY`)와 그룹 필터(`HAVING`)의 차이, 그리고 집계 결과를 흔들어 놓는 **NULL**의 특성을 함께 익힙니다.

> [!DOWNLOAD]
> 사전 준비: RDS 인스턴스 `cd-pg-1234`와 `dvdrental`. 사전 구축되는 리소스는 없습니다.

> [!CONCEPT] 집계 함수란?
>
> 여러 행의 값을 **하나의 결과로 요약**하는 함수입니다. `GROUP BY`와 함께 쓰면 그룹마다 하나씩 결과가 나옵니다.
>
> | 함수 | 결과 | NULL 처리 |
> |---|---|---|
> | `COUNT(*)` | 행 수 | NULL도 셈 |
> | `COUNT(열)` | 값이 있는 행 수 | NULL 제외 |
> | `SUM`, `AVG` | 합계, 평균 | NULL 제외 |
> | `MIN`, `MAX` | 최솟값, 최댓값 | NULL 제외 |
> | `PERCENTILE_CONT(p)` | 연속형 백분위수(보간한 실수) | NULL 제외 |
> | `PERCENTILE_DISC(p)` | 이산형 백분위수(실제 존재하는 값) | NULL 제외 |
> | `STDDEV_SAMP` | 표본 표준편차 | NULL 제외 |
> | `STRING_AGG(열, 구분자)` | 문자열 이어 붙이기 | NULL 제외 |

> [!ARCHITECTURE] 실습 아키텍처 다이어그램 - SQL 실습 환경
>
> ```
> [내 PC: pgAdmin 4 Query Tool] --TCP 5432--> [RDS PostgreSQL cd-pg-1234] --> dvdrental
> ```

## 실습 시작 전 · 계정과 콘솔 준비

교안 `03-3_집계함수_null`를 보면서 진행합니다.

1. [AWS Management Console](https://console.aws.amazon.com/)에 로그인하고 리전이 **아시아 태평양(서울) ap-northeast-2**인지 확인합니다.
2. **RDS → 데이터베이스**에서 2-2에서 만든 `cd-pg-1234`의 상태를 확인합니다. **중지됨**이면 [[작업]] → **시작**을 클릭하고 **사용 가능**이 될 때까지 3~5분 기다립니다.
3. pgAdmin 4를 실행하고 `postgresqlLab` → **Databases → dvdrental**을 선택한 뒤 **Tools → Query Tool**을 엽니다.
4. Query Tool 탭 제목이 `dvdrental/postgres@postgresqlLab`인지 확인합니다. 접속이 안 되면 IP가 바뀐 경우가 많으므로 2-2 태스크 2의 28번 단계로 보안 그룹에 **내 IP**를 다시 추가합니다.

> [!NOTE] SQL 실행 방법
>
> Query Tool에서 여러 SQL을 적어 두고 실행할 문장만 드래그해 선택한 뒤 [[F5]]를 누르면 선택한 부분만 실행됩니다. 결과는 아래 **Data Output** 탭에 나옵니다.

## 태스크 1: 기본 집계 함수

### 1.1 COUNT, SUM, AVG, MIN, MAX

1. 테이블 전체를 하나의 값으로 요약합니다.

```sql
SELECT COUNT(*) AS customers, COUNT(email) AS with_email FROM customer;
SELECT SUM(amount)  AS total_amount,
       AVG(amount)  AS avg_amount,
       MIN(amount)  AS min_amount,
       MAX(amount)  AS max_amount
FROM payment;
```

> [!OUTPUT]
> ```
> total_amount | avg_amount         | min_amount | max_amount
> 61312.04     | 4.2006056453822965 | 0.00       | 11.99
> ```

> [!NOTE] 확인 기준
>
> 총 결제 금액이 `61312.04`이면 dvdrental이 2-2에서 정상 복원된 것입니다. 평균은 소수점 자리가 길게 나오므로 실무에서는 `round(AVG(amount), 2)`로 표시합니다.

### 1.2 GROUP BY로 그룹별 집계

2. 고객별, 직원별로 묶어서 집계합니다.

```sql
SELECT customer_id, SUM(amount) AS total_spent
FROM payment
GROUP BY customer_id
ORDER BY total_spent DESC
LIMIT 5;

SELECT staff_id, COUNT(*) AS payments, round(AVG(amount), 2) AS avg_amount
FROM payment
GROUP BY staff_id;

SELECT customer_id, MIN(amount), MAX(amount)
FROM payment
GROUP BY customer_id
LIMIT 5;
```

> [!IMPORTANT]
> `GROUP BY`를 쓰면 `SELECT`에는 **GROUP BY에 쓴 열**과 **집계 함수**만 올 수 있습니다. `SELECT customer_id, amount ... GROUP BY customer_id`처럼 쓰면 `column "payment.amount" must appear in the GROUP BY clause or be used in an aggregate function` 오류가 납니다.

✅ **태스크 완료**: 전체 집계와 그룹별 집계를 구했습니다.

## 태스크 2: 통계·문자열 집계 함수

### 2.1 중위수: PERCENTILE_CONT와 PERCENTILE_DISC

3. 평균은 극단값에 흔들리므로 **중위수(50% 백분위수)**도 함께 봅니다.

```sql
SELECT round(avg(amount), 2) AS avg_amount,
       PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY amount) AS median_cont,
       PERCENTILE_DISC(0.5) WITHIN GROUP (ORDER BY amount) AS median_disc
FROM payment;
```

4. 고객별 중위수와 표준편차를 구합니다.

```sql
SELECT customer_id,
       PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY amount) AS median_cont,
       PERCENTILE_DISC(0.5) WITHIN GROUP (ORDER BY amount) AS median_disc,
       round(STDDEV_SAMP(amount), 2) AS stddev_amount
FROM payment
GROUP BY customer_id
LIMIT 5;
```

> [!CONCEPT] CONT와 DISC는 무엇이 다를까?
>
> 값이 `1, 2, 3, 4`일 때 중위수를 구하면 `PERCENTILE_CONT(0.5)`는 2와 3 사이를 보간한 **2.5**를, `PERCENTILE_DISC(0.5)`는 실제로 존재하는 값 중 하나인 **2**를 돌려줍니다. 데이터에 있는 값으로 보고해야 하면 DISC, 연속적인 측정값이면 CONT를 씁니다.

### 2.2 STRING_AGG

5. 여러 행의 문자열을 하나로 이어 붙입니다.

```sql
SELECT STRING_AGG(country, ', ' ORDER BY country) FROM country;

-- 고객별 대여한 영화 제목 목록 (JOIN은 5-1에서 자세히 다룹니다)
SELECT customer_id, STRING_AGG(title, ', ') AS rented_titles
FROM rental
JOIN inventory USING (inventory_id)
JOIN film USING (film_id)
GROUP BY customer_id
LIMIT 3;
```

✅ **태스크 완료**: 중위수, 표준편차, 문자열 집계를 구했습니다.

## 태스크 3: WHERE와 HAVING

6. `WHERE`는 **그룹을 만들기 전 행**을, `HAVING`은 **그룹을 만든 뒤 집계 결과**를 거릅니다.

```sql
-- 총 결제액이 100달러 이상인 고객
SELECT customer_id, SUM(amount) AS total_spent
FROM payment
GROUP BY customer_id
HAVING SUM(amount) >= 100
ORDER BY total_spent DESC;

-- 2007년 3월 결제만 대상으로(WHERE), 그달 10건 이상 결제한 고객(HAVING)
SELECT customer_id, COUNT(*) AS cnt
FROM payment
WHERE payment_date >= '2007-03-01' AND payment_date < '2007-04-01'
GROUP BY customer_id
HAVING COUNT(*) >= 10
ORDER BY cnt DESC;
```

7. 집계 함수를 `WHERE`에 쓰면 오류가 납니다.

```sql
SELECT customer_id, SUM(amount)
FROM payment
WHERE SUM(amount) >= 100      -- 오류
GROUP BY customer_id;
```

> [!OUTPUT]
> ```
> ERROR:  aggregate functions are not allowed in WHERE
> ```

> [!NOTE] 확인 기준
>
> 3-1에서 배운 실행 순서(FROM → WHERE → GROUP BY → HAVING → SELECT)로 설명할 수 있어야 합니다. `WHERE`가 실행될 때는 아직 그룹도 합계도 없습니다.

✅ **태스크 완료**: 행 필터와 그룹 필터를 구분해 사용했습니다.

## 태스크 4: NULL의 특성

### 4.1 NULL이란?

NULL은 **값이 존재하지 않음(알 수 없음)**을 뜻합니다. 0이나 빈 문자열 `''`과 다릅니다.

| 비교 | 결과 |
|---|---|
| `NULL + 1` | NULL |
| `NULL = NULL` | NULL(참이 아님) |
| `NULL IS NULL` | true |
| `COUNT(*)` vs `COUNT(열)` | NULL 행을 세느냐 안 세느냐의 차이 |

8. NULL 연산과 비교를 직접 확인합니다.

```sql
SELECT NULL + 100 AS plus, NULL = NULL AS eq, NULL IS NULL AS is_null;
SELECT COUNT(*) FROM rental WHERE return_date = NULL;    -- 0건 (잘못된 비교)
SELECT COUNT(*) FROM rental WHERE return_date IS NULL;   -- 미반납 건수
```

> [!OUTPUT]
> ```
> plus | eq | is_null
>      |    | true
>
> count       count
> 0           183
> ```

### 4.2 NULL이 집계에 미치는 영향

9. 반납일이 없는 행 때문에 `COUNT(*)`와 `COUNT(return_date)`가 달라집니다.

```sql
SELECT COUNT(*) AS all_rentals,
       COUNT(return_date) AS returned,
       COUNT(*) - COUNT(return_date) AS not_returned
FROM rental;
```

10. `COALESCE`로 NULL을 대체값으로 바꿉니다.

```sql
SELECT address, COALESCE(address2, '(없음)') AS address2 FROM address LIMIT 5;
```

### 4.3 NULL이 생기는 이유

| 원인 | 예 |
|---|---|
| 입력 누락 | 회원 가입 때 선택 항목을 비움 |
| NULL을 허용하는 열 | `address.address2`, `rental.return_date` |
| 아직 일어나지 않은 사건 | 반납 전이라 반납일이 없음 |
| 외래 키 대상 삭제 | `ON DELETE SET NULL`로 참조가 끊김 |
| 정규화가 덜 된 설계 | 고객 선호 분야를 `pref1`, `pref2`, `pref3` 열로 두면 1개만 고른 고객은 2개 열이 NULL |

> [!CONCEPT] 왜 정규화가 덜 되면 NULL이 많아질까?
>
> 선호 분야를 열 3개로 고정하면 선택 개수만큼 빈 열이 생기고, "선호 분야 4개"를 받으려면 테이블 구조를 바꿔야 합니다. 고객–선호 분야를 별도 테이블의 행으로 저장하면 NULL 없이 개수 제한도 사라집니다. 11-2 정규화에서 다시 다룹니다.

✅ **태스크 완료**: NULL의 비교·연산·집계 특성과 발생 원인을 확인했습니다.

> [!TROUBLESHOOTING]
>
> | 증상 | 원인 | 확인·해결 |
> |---|---|---|
> | `must appear in the GROUP BY clause` | SELECT에 그룹 기준이 아닌 일반 열 | 그 열을 GROUP BY에 추가하거나 집계 함수로 감싸기 |
> | `aggregate functions are not allowed in WHERE` | 집계 조건을 WHERE에 씀 | HAVING으로 옮기기 |
> | `IS NULL` 대신 `= NULL`로 0건 | NULL은 `=`로 비교할 수 없음 | `IS NULL`, `IS NOT NULL` 사용 |
> | 평균이 예상보다 큼 | NULL 행이 분모에서 빠짐 | NULL을 0으로 볼지 결정하고 필요하면 `AVG(COALESCE(열, 0))` |

### 제출

| 항목 | 내용 |
|---|---|
| SQL 1 | 등급(`rating`)별 영화 수, 평균 대여료, 평균 길이(소수 첫째 자리) |
| SQL 2 | 결제 건수가 40건 이상인 고객의 ID와 총 결제액(총액 내림차순) |
| SQL 3 | 매장(`store_id`)별 고객 수와 활성 고객 수 |
| 서술 | `COUNT(*)`와 `COUNT(return_date)`가 다른 이유를 NULL로 설명 |

## 리소스 정리

> [!WARNING]
> 실습이 끝나면 **반드시** RDS 인스턴스를 중지합니다. 다음 주차에도 사용하므로 삭제하지 않습니다.

### 태스크 1: 인스턴스 중지

1. **RDS 콘솔 → 데이터베이스**에서 `cd-pg-1234`를 선택하고 [[작업]] → **일시적으로 중지**를 클릭합니다.
2. 상태가 **중지 중 → 중지됨**으로 바뀌는지 확인합니다.

✅ **리소스 정리 완료**: 인스턴스를 중지했습니다.

## 💡 핵심 포인트 정리

🧮
**집계는 여러 행을 하나로**
COUNT·SUM·AVG·MIN·MAX에 PERCENTILE·STRING_AGG까지 상황에 맞게 씁니다.

🚦
**WHERE는 행, HAVING은 그룹**
집계 결과로 거를 때는 반드시 HAVING을 씁니다.

🕳️
**NULL은 값이 아니라 상태**
`= NULL`이 아니라 `IS NULL`로 비교하고, 집계에서 빠진다는 점을 기억합니다.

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
| 태스크 1 | 셀 2: 전체·그룹별 집계 | 코랩 → RDS |
| 태스크 2 | 셀 3: 중위수·표준편차·STRING_AGG | 코랩 → RDS |
| 태스크 3 | 셀 4: HAVING 쿼리 | 코랩 → RDS |
| 태스크 4 | 셀 5: NULL 비교·COUNT 비교 | 코랩 → RDS |

> [!WARNING] 권한과 비용
>
> DB 암호는 코드에 쓰지 말고 **보안 비밀**에서 불러옵니다. 5432 포트를 `0.0.0.0/0`으로 열어 둔 채 두면 누구나 접속을 시도할 수 있으므로, 실습이 끝나면 인바운드 규칙을 **내 IP**로 되돌리고 인스턴스를 중지합니다.
