---
title: '윈도우 함수'
week: 7
session: 2
awsServices:
  - Amazon RDS for PostgreSQL
learningObjectives:
  - 일반 집계 함수와 윈도우 함수의 차이를 설명할 수 있습니다.
  - OVER 절의 PARTITION BY·ORDER BY·프레임(ROWS BETWEEN)을 지정할 수 있습니다.
  - 순위·집계·값 참조·분포 함수로 고객별 결제 흐름을 분석할 수 있습니다.
---

> [!TIP]
> `GROUP BY`는 그룹마다 한 줄만 남기지만, 분석에서는 "각 결제 건을 그대로 보면서 그 고객의 누적액·직전 결제액·순위"를 함께 보고 싶을 때가 많습니다. **윈도우 함수**는 행을 줄이지 않고 행마다 범위(윈도우) 계산 결과를 붙입니다. 이 차시에서는 `payment`로 다섯 가지 윈도우 함수를 익히고, 고객별 결제 히스토리를 한 번의 쿼리로 만듭니다.

> [!DOWNLOAD]
> 사전 준비: RDS 인스턴스 `cd-pg-1234`와 `dvdrental`. 조회만 하므로 데이터가 바뀌지 않습니다. 결과 시각화는 교안 Drive의 `CD7-2.고객별_결제히스토리_윈도우함수.ipynb`를 씁니다.

> [!CONCEPT] 윈도우 함수의 종류
>
> | 분류 | 함수 | 하는 일 |
> |---|---|---|
> | 순위 | `ROW_NUMBER()`, `RANK()`, `DENSE_RANK()`, `NTILE(n)` | 순번, 동점 처리 방식이 다른 순위, n개 구간 번호 |
> | 집계 | `SUM()`, `AVG()`, `COUNT()`, `MIN()`, `MAX()` + `OVER` | 행을 유지한 채 그룹 합계·누적합 |
> | 값 참조 | `LAG()`, `LEAD()`, `FIRST_VALUE()`, `LAST_VALUE()`, `NTH_VALUE()` | 이전·다음·처음·마지막·n번째 행의 값 |
> | 분포 | `CUME_DIST()`, `PERCENT_RANK()` | 0~1 사이 누적 분포, 백분위 순위 |
>
> 기본 문법은 `함수() OVER (PARTITION BY 묶을 열 ORDER BY 순서 열 ROWS BETWEEN 시작 AND 끝)`입니다.

> [!ARCHITECTURE] 실습 아키텍처 다이어그램 - SQL 실습 환경
>
> ```
> [내 PC: pgAdmin 4 Query Tool] --TCP 5432--> [RDS PostgreSQL cd-pg-1234] --> dvdrental
> ```

## 실습 시작 전 · 계정과 콘솔 준비

교안 `07-2_윈도우함수`를 보면서 진행합니다.

1. [AWS Management Console](https://console.aws.amazon.com/)에 로그인하고 리전이 **아시아 태평양(서울) ap-northeast-2**인지 확인합니다.
2. **RDS → 데이터베이스**에서 2-2에서 만든 `cd-pg-1234`의 상태를 확인합니다. **중지됨**이면 [[작업]] → **시작**을 클릭하고 **사용 가능**이 될 때까지 3~5분 기다립니다.
3. pgAdmin 4를 실행하고 `postgresqlLab` → **Databases → dvdrental**을 선택한 뒤 **Tools → Query Tool**을 엽니다.
4. Query Tool 탭 제목이 `dvdrental/postgres@postgresqlLab`인지 확인합니다. 접속이 안 되면 IP가 바뀐 경우가 많으므로 2-2 태스크 2의 28번 단계로 보안 그룹에 **내 IP**를 다시 추가합니다.

> [!NOTE] SQL 실행 방법
>
> Query Tool에서 여러 SQL을 적어 두고 실행할 문장만 드래그해 선택한 뒤 [[F5]]를 누르면 선택한 부분만 실행됩니다. 결과는 아래 **Data Output** 탭에 나옵니다.

## 태스크 1: GROUP BY와 OVER 비교

1. 두 쿼리를 실행하고 결과 행 수를 비교합니다.

```sql
-- 일반 집계: 고객당 1행
SELECT customer_id, SUM(amount)
FROM payment
GROUP BY customer_id
ORDER BY 1;

-- 윈도우 함수: 결제 건마다 1행 + 고객별 누적합
SELECT customer_id, payment_date, amount,
       SUM(amount) OVER (PARTITION BY customer_id ORDER BY payment_date) AS running_total
FROM payment
ORDER BY customer_id, payment_date;
```

> [!NOTE] 확인 기준
>
> 첫 번째는 599행, 두 번째는 14596행입니다. 두 번째 결과에서 고객 1의 마지막 `running_total`이 첫 번째 결과의 고객 1 합계와 같아야 합니다.

2. `ORDER BY`를 빼면 어떻게 될까요? 프레임이 파티션 전체가 되어 모든 행에 같은 합계가 붙습니다.

```sql
SELECT customer_id, amount,
       SUM(amount) OVER (PARTITION BY customer_id) AS customer_total,
       round(amount / SUM(amount) OVER (PARTITION BY customer_id) * 100, 1) AS pct
FROM payment
WHERE customer_id = 1;
```

> [!CONCEPT] 프레임(ROWS BETWEEN)
>
> | 지정 | 범위 |
> |---|---|
> | `ORDER BY` 없음 | 파티션 전체 |
> | `ORDER BY`만 있음(기본) | 파티션 처음 ~ **현재 행과 같은 값까지**(`RANGE ... CURRENT ROW`) |
> | `ROWS BETWEEN 6 PRECEDING AND CURRENT ROW` | 앞의 6행 + 현재 행(7행 이동 범위) |
> | `ROWS BETWEEN CURRENT ROW AND 2 FOLLOWING` | 현재 행 + 뒤의 2행 |
> | `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING` | 파티션 전체 |

✅ **태스크 완료**: 같은 합계를 GROUP BY와 OVER로 구하고 차이를 확인했습니다.

## 태스크 2: 순위 함수

3. 결제 금액 순위를 세 가지 방식으로 매기고 비교합니다. 범위를 줄이려고 고객 1만 봅니다.

```sql
SELECT payment_id, amount,
       ROW_NUMBER() OVER (ORDER BY amount DESC) AS row_num,
       RANK()       OVER (ORDER BY amount DESC) AS rnk,
       DENSE_RANK() OVER (ORDER BY amount DESC) AS dense_rnk,
       NTILE(4)     OVER (ORDER BY amount DESC) AS quartile
FROM payment
WHERE customer_id = 1;
```

> [!NOTE] 확인 기준
>
> 같은 금액이 여러 건이면 `row_num`은 계속 1, 2, 3…으로 늘고, `rnk`는 같은 순위 뒤에 번호를 **건너뛰며**(1, 1, 3), `dense_rnk`는 **이어서**(1, 1, 2) 매깁니다. `quartile`은 행을 4묶음으로 나눈 번호입니다. 교안의 `NTILE(10) OVER(PARTITION BY amount ...)`처럼 금액으로 파티션을 나누면 같은 금액끼리만 나뉘므로 `PARTITION BY`를 빼야 전체를 10구간으로 나눕니다.

4. 파티션별 순위의 대표 활용: 매장별 결제 총액 상위 3명 고객을 구합니다.

```sql
SELECT *
FROM (
    SELECT c.store_id, p.customer_id, SUM(p.amount) AS total,
           RANK() OVER (PARTITION BY c.store_id ORDER BY SUM(p.amount) DESC) AS rnk
    FROM payment p
    JOIN customer c ON p.customer_id = c.customer_id
    GROUP BY c.store_id, p.customer_id
) t
WHERE rnk <= 3
ORDER BY store_id, rnk;
```

> [!NOTE] 확인 기준
>
> 윈도우 함수는 `WHERE`에서 바로 쓸 수 없으므로 서브쿼리(또는 CTE)로 감싼 뒤 바깥에서 거릅니다. 매장마다 3행(동점이 있으면 더 많이)이 나옵니다.

✅ **태스크 완료**: 순위 함수의 동점 처리 차이와 그룹별 Top-N을 확인했습니다.

## 태스크 3: 값 참조 함수와 분포 함수

5. 고객 1, 2의 결제 흐름을 값 참조 함수로 봅니다.

```sql
SELECT customer_id, payment_date, amount,
       LAG(amount)  OVER w AS previous_amount,
       LEAD(amount) OVER w AS next_amount,
       FIRST_VALUE(amount) OVER w AS first_amount,
       LAST_VALUE(amount)  OVER (PARTITION BY customer_id ORDER BY payment_date
                                 ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING) AS last_amount,
       NTH_VALUE(amount, 2) OVER w AS second_amount
FROM payment
WHERE customer_id IN (1, 2)
WINDOW w AS (PARTITION BY customer_id ORDER BY payment_date)
ORDER BY customer_id, payment_date;
```

> [!NOTE] 확인 기준
>
> - 고객마다 첫 행의 `previous_amount`와 마지막 행의 `next_amount`는 NULL입니다.
> - `second_amount`는 고객별 **첫 행에서만 NULL**입니다. 기본 프레임이 "처음 ~ 현재 행"이라 첫 행에서는 두 번째 행이 아직 범위에 없기 때문입니다.
> - `LAST_VALUE`에 프레임을 지정하지 않으면 "현재 행까지"의 마지막, 즉 자기 자신이 나옵니다. 그래서 `UNBOUNDED FOLLOWING`까지 넓혔습니다.
> - `WINDOW w AS (...)`는 같은 OVER 절을 이름 붙여 재사용하는 문법입니다.

6. 분포 함수로 고객 1의 결제가 그 고객 안에서 어느 위치인지 봅니다.

```sql
SELECT amount,
       round(CUME_DIST()    OVER (ORDER BY amount)::numeric, 3) AS cume_dist,
       round(PERCENT_RANK() OVER (ORDER BY amount)::numeric, 3) AS percent_rank
FROM payment
WHERE customer_id = 1;
```

> [!NOTE] 확인 기준
>
> 가장 큰 금액 행의 `cume_dist`는 1.000, 가장 작은 금액 행의 `percent_rank`는 0.000입니다. 중위수가 필요하면 3-3에서 배운 `PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY amount)`를 씁니다(이것은 OVER가 아닌 집계 함수입니다).

✅ **태스크 완료**: 이전·다음·n번째 값을 참조하고, 프레임이 결과에 주는 영향을 확인했습니다.

## 태스크 4: 고객별 결제 히스토리 분석

7. 지금까지의 함수를 한 쿼리에 모아 고객별 결제 히스토리를 만듭니다.

```sql
SELECT customer_id, payment_date, amount,
       ROW_NUMBER() OVER w                    AS row_num,        -- 결제 순번
       SUM(amount)  OVER (w ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS running_total,  -- 누적
       LAG(amount, 1, 0)  OVER w              AS prev_amount,    -- 이전 결제(없으면 0)
       LEAD(amount, 1, 0) OVER w              AS next_amount,    -- 다음 결제(없으면 0)
       FIRST_VALUE(amount) OVER w             AS first_amount,   -- 첫 결제
       RANK() OVER (PARTITION BY customer_id ORDER BY amount DESC) AS amount_rank  -- 금액 순위
FROM payment
WINDOW w AS (PARTITION BY customer_id ORDER BY payment_date)
ORDER BY customer_id, payment_date;
```

8. 고객별 **월** 결제액과 전월 대비 증감을 구합니다. 교안 쿼리의 `LAG() OVER (PARTITION BY customer_id)`에는 `ORDER BY`가 없어 순서가 보장되지 않으므로 `ORDER BY payment_month`를 넣었습니다.

```sql
WITH monthly AS (
    SELECT customer_id,
           DATE_TRUNC('month', payment_date) AS payment_month,
           SUM(amount) AS total_amount
    FROM payment
    GROUP BY customer_id, DATE_TRUNC('month', payment_date)
)
SELECT customer_id, payment_month::date, total_amount,
       LAG(total_amount) OVER (PARTITION BY customer_id ORDER BY payment_month) AS pre_amount,
       total_amount - LAG(total_amount) OVER (PARTITION BY customer_id ORDER BY payment_month) AS growth_amount
FROM monthly
ORDER BY customer_id, payment_month;
```

9. 7번 결과를 CSV로 저장합니다. Query Tool 결과 영역 위의 **Save results to file**(다운로드 아이콘)을 클릭하면 `.csv`로 내려받아집니다.

> [!NOTE] 확인 기준
>
> 7번 결과는 14596행입니다. 고객별 마지막 행의 `running_total`이 태스크 1의 고객 합계와 같고, `amount_rank = 1`인 행이 그 고객의 최대 결제 금액이면 성공입니다.

✅ **태스크 완료**: 윈도우 함수 여섯 가지를 조합해 고객별 결제 히스토리와 월별 증감을 만들었습니다.

> [!TROUBLESHOOTING]
>
> | 증상 | 원인 | 확인·해결 |
> |---|---|---|
> | `window functions are not allowed in WHERE` | WHERE에서 윈도우 함수 사용 | 서브쿼리·CTE로 감싸고 바깥 WHERE에서 필터 |
> | `LAST_VALUE`가 현재 행 값과 같음 | 기본 프레임이 현재 행까지 | `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING` |
> | 누적합이 같은 시각 결제에서 한꺼번에 뛰어오름 | 기본 프레임 `RANGE`가 동일 값 행을 묶음 | `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` 명시 |
> | `LAG` 결과가 뒤죽박죽 | OVER에 `ORDER BY` 없음 | 순서 기준 열을 반드시 지정 |

### 제출

| 항목 | 내용 |
|---|---|
| 순위 | 고객 1의 RANK와 DENSE_RANK가 달라지는 행 캡처 |
| Top-N | 매장별 결제 총액 상위 3명 |
| 히스토리 | 7번 결과 CSV와, 고른 고객 1명의 결제 흐름 그래프(코랩) |

## 리소스 정리

> [!WARNING]
> 실습이 끝나면 **반드시** RDS 인스턴스를 중지합니다. 다음 주차에도 사용하므로 삭제하지 않습니다.

### 태스크 1: 인스턴스 중지

1. **RDS 콘솔 → 데이터베이스**에서 `cd-pg-1234`를 선택하고 [[작업]] → **일시적으로 중지**를 클릭합니다.
2. 상태가 **중지 중 → 중지됨**으로 바뀌는지 확인합니다.

✅ **리소스 정리 완료**: 인스턴스를 중지했습니다.

## 💡 핵심 포인트 정리

🪟
**행을 유지하는 집계**
`OVER`를 붙이면 GROUP BY처럼 줄이지 않고 행마다 계산 결과를 붙입니다.

🏅
**ROW_NUMBER·RANK·DENSE_RANK**
동점을 어떻게 처리하느냐가 다릅니다. 그룹별 Top-N은 서브쿼리로 감싸 거릅니다.

↔️
**LAG·LEAD와 프레임**
이전·다음 값을 참조하고, `LAST_VALUE`·`NTH_VALUE`는 프레임 범위를 꼭 확인합니다.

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
| 태스크 1~3 | 셀 2: 각 쿼리를 `q()`로 실행 | 코랩 → RDS |
| 태스크 4 | 셀 3: 7번 결과 `DataFrame`을 교안 노트북 `CD7-2`의 ⑤ pandas 검증·⑥ 시각화 셀에 넣기(또는 9번 CSV를 ② 업로드) | 코랩 |

> [!WARNING] 권한과 비용
>
> DB 암호는 코드에 쓰지 말고 **보안 비밀**에서 불러옵니다. 5432 포트를 `0.0.0.0/0`으로 열어 둔 채 두면 누구나 접속을 시도할 수 있으므로, 실습이 끝나면 인바운드 규칙을 **내 IP**로 되돌리고 인스턴스를 중지합니다.
>
> 교안 노트북 `CD7-2.고객별_결제히스토리_윈도우함수.ipynb`는 CSV 업로드 방식이라 RDS 포트를 열 필요가 없습니다. pgAdmin에서 CSV를 내려받아 업로드하는 방법을 권장합니다.
