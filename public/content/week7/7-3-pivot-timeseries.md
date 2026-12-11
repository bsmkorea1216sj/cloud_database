---
title: 'Pivot과 시계열 분석'
week: 7
session: 3
awsServices:
  - Amazon RDS for PostgreSQL
learningObjectives:
  - CASE와 UNION ALL로 데이터세트의 행과 열을 바꿀 수 있습니다.
  - 집계 함수와 윈도우 함수로 일별 매출, 7일 이동평균, 월 누계를 만들 수 있습니다.
  - LAG로 전월 대비 성장률을 계산하고 결과를 시각화할 수 있습니다.
---

> [!TIP]
> 분석가는 흔히 DB에서 원본을 내려받아 엑셀이나 Python으로 가공합니다. 하지만 데이터가 크면 메모리가 부족하고, 매번 같은 수작업을 반복해야 합니다. **SQL로 분석용 데이터세트를 DB 안에서 만들어** 두면 빠르고, 뷰·함수·예약 작업으로 자동화할 수 있으며, Python에서는 전처리 없이 바로 그래프만 그리면 됩니다. 이 차시에서는 Pivot을 복습하고 dvdrental 결제로 네 가지 시계열 데이터세트를 만듭니다.

> [!DOWNLOAD]
> 사전 준비: RDS 인스턴스 `cd-pg-1234`와 `dvdrental`. 시각화는 교안 Drive의 `CD7-3.7일이동평균선_시각화_수정본.ipynb`, `CD7-3.전월대비_성장률_LAG_시각화.ipynb`를 씁니다.

> [!CONCEPT] Pivot과 Unpivot
>
> | 변환 | 방향 | SQL 방법 | 쓰임 |
> |---|---|---|---|
> | Pivot | 행 → 열 | `CASE WHEN` + 집계, PostgreSQL은 `FILTER` | 보고서 표, 교차표 |
> | Unpivot | 열 → 행 | `UNION ALL`, PostgreSQL은 `LATERAL (VALUES ...)` | 분석·시각화용 긴(long) 형식 |
>
> 5-3에서 진료 통계로 연습한 방법을 dvdrental 고객 데이터에 다시 적용합니다.

> [!ARCHITECTURE] 실습 아키텍처 다이어그램 - SQL 실습 환경
>
> ```
> [내 PC: pgAdmin 4 Query Tool] --TCP 5432--> [RDS PostgreSQL cd-pg-1234] --> dvdrental
> ```

## 실습 시작 전 · 계정과 콘솔 준비

교안 `07-3_pivot_시계열분석`를 보면서 진행합니다.

1. [AWS Management Console](https://console.aws.amazon.com/)에 로그인하고 리전이 **아시아 태평양(서울) ap-northeast-2**인지 확인합니다.
2. **RDS → 데이터베이스**에서 2-2에서 만든 `cd-pg-1234`의 상태를 확인합니다. **중지됨**이면 [[작업]] → **시작**을 클릭하고 **사용 가능**이 될 때까지 3~5분 기다립니다.
3. pgAdmin 4를 실행하고 `postgresqlLab` → **Databases → dvdrental**을 선택한 뒤 **Tools → Query Tool**을 엽니다.
4. Query Tool 탭 제목이 `dvdrental/postgres@postgresqlLab`인지 확인합니다. 접속이 안 되면 IP가 바뀐 경우가 많으므로 2-2 태스크 2의 28번 단계로 보안 그룹에 **내 IP**를 다시 추가합니다.

> [!NOTE] SQL 실행 방법
>
> Query Tool에서 여러 SQL을 적어 두고 실행할 문장만 드래그해 선택한 뒤 [[F5]]를 누르면 선택한 부분만 실행됩니다. 결과는 아래 **Data Output** 탭에 나옵니다.

## 태스크 1: Pivot·Unpivot 복습

1. 매장별 활성·비활성 고객 수를 한 행에 펼칩니다.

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
> 2행이 나오고 두 열의 합이 매장 1은 326, 매장 2는 273입니다. dvdrental의 `activebool`은 모든 행이 `true`라 교안 예제 그대로 쓰면 비활성이 0으로 나오므로 `active` 열을 씁니다.

2. 고객 한 명의 이름·이메일 열을 "속성-값" 행으로 풉니다.

```sql
SELECT customer_id, 'first_name' AS field, first_name AS value FROM customer WHERE customer_id = 1
UNION ALL
SELECT customer_id, 'last_name', last_name FROM customer WHERE customer_id = 1
UNION ALL
SELECT customer_id, 'email', email FROM customer WHERE customer_id = 1;
```

> [!OUTPUT]
> ```
>  customer_id |   field    |               value
> -------------+------------+-----------------------------------
>            1 | first_name | Mary
>            1 | last_name  | Smith
>            1 | email      | mary.smith@sakilacustomer.org
> ```

✅ **태스크 완료**: CASE로 Pivot, UNION ALL로 Unpivot을 했습니다.

## 태스크 2: 일별 매출과 7일 이동평균

3. 날짜별 결제 건수·평균·합계를 구합니다. 그래프의 가로축(날짜)과 세로축(금액)이 되는 데이터세트입니다.

```sql
SELECT DATE(payment_date)        AS sales_date,
       count(*)                  AS sales_count,
       AVG(amount)::numeric(10,2) AS average_sales,
       SUM(amount)               AS total_sales
FROM payment
GROUP BY DATE(payment_date)
ORDER BY sales_date;
```

> [!NOTE] 확인 기준
>
> 첫 날짜는 `2007-02-14`, 마지막은 `2007-05-14`입니다. 결제가 없는 날은 행이 없다는 점도 확인합니다(빈 날을 0으로 채우려면 7-1의 재귀 CTE나 `generate_series`로 달력을 만들어 LEFT JOIN합니다).

4. 하루하루의 들쭉날쭉한 값 대신 흐름을 보기 위해 **7일 이동평균**을 붙입니다. 집계 결과에 다시 윈도우 함수를 쓰므로 `AVG(SUM(amount)) OVER (...)` 형태가 됩니다.

```sql
SELECT payment_date::date AS sales_date,
       SUM(amount) AS daily_total,
       ROUND(AVG(SUM(amount)) OVER (ORDER BY payment_date::date
                                    ROWS BETWEEN 6 PRECEDING AND CURRENT ROW), 2) AS moving_avg_7days,
       CASE WHEN COUNT(*) OVER (ORDER BY payment_date::date
                                ROWS BETWEEN 6 PRECEDING AND CURRENT ROW) = 7
            THEN ROUND(AVG(SUM(amount)) OVER (ORDER BY payment_date::date
                                              ROWS BETWEEN 6 PRECEDING AND CURRENT ROW), 2)
       END AS moving_avg_7days_strict
FROM payment
GROUP BY payment_date::date
ORDER BY sales_date;
```

> [!NOTE] 확인 기준
>
> 처음 6행은 앞쪽 데이터가 7개가 안 되므로 `moving_avg_7days`는 있는 만큼만 평균하고, `moving_avg_7days_strict`는 NULL입니다. 7번째 행부터 두 열이 같아집니다.

> [!CONCEPT] "7일"이 아니라 "7행"일 수도 있다
>
> `ROWS BETWEEN 6 PRECEDING`은 **7개 행**입니다. 3번에서 본 것처럼 결제가 없는 날은 행이 없으므로, 날짜가 띄엄띄엄이면 실제로는 7일보다 긴 기간의 평균이 됩니다. 정확히 달력 7일이 필요하면 `RANGE BETWEEN INTERVAL '6 days' PRECEDING AND CURRENT ROW`를 쓰거나 빈 날을 0으로 채운 뒤 계산합니다.

5. 4번 결과를 **Save results to file**로 CSV 저장합니다.

✅ **태스크 완료**: 일별 매출과 7일 이동평균 데이터세트를 만들었습니다.

## 태스크 3: 당월 누계와 전월 대비 성장률

6. 날짜별 매출과 함께 **그달 1일부터의 누계**를 구합니다. 월이 바뀌면 누계가 0부터 다시 시작해야 하므로 `PARTITION BY` 월을 씁니다.

```sql
SELECT TO_CHAR(payment_date, 'YYYY-MM') AS year_month,
       DATE(payment_date)               AS sales_date,
       SUM(amount)                      AS daily_sales,
       SUM(SUM(amount)) OVER (PARTITION BY TO_CHAR(payment_date, 'YYYY-MM')
                              ORDER BY DATE(payment_date)) AS cumulative_sales
FROM payment
GROUP BY TO_CHAR(payment_date, 'YYYY-MM'), DATE(payment_date)
ORDER BY year_month, sales_date;
```

7. 월별 매출과 `LAG`로 가져온 전월 매출로 성장률(%)을 계산합니다. 전월이 0이면 나눗셈 오류가 나므로 `NULLIF`로 막습니다.

```sql
SELECT TO_CHAR(payment_date, 'YYYY-MM') AS year_month,
       SUM(amount) AS monthly_sales,
       LAG(SUM(amount)) OVER (ORDER BY TO_CHAR(payment_date, 'YYYY-MM')) AS pre_month_sales,
       ROUND((SUM(amount) - LAG(SUM(amount)) OVER (ORDER BY TO_CHAR(payment_date, 'YYYY-MM')))
             / NULLIF(LAG(SUM(amount)) OVER (ORDER BY TO_CHAR(payment_date, 'YYYY-MM')), 0)
             * 100, 2) AS growth_pct
FROM payment
GROUP BY TO_CHAR(payment_date, 'YYYY-MM')
ORDER BY year_month;
```

> [!OUTPUT]
> ```
>  year_month | monthly_sales | pre_month_sales | growth_pct
> ------------+---------------+-----------------+------------
>  2007-02    |       8351.84 |                 |
>  2007-03    |      23886.56 |         8351.84 |     186.00
>  2007-04    |      28559.46 |        23886.56 |      19.56
>  2007-05    |        514.18 |        28559.46 |     -98.20
> ```

> [!NOTE] 확인 기준
>
> 네 달 매출 합이 `payment` 전체 합 61312.04와 같아야 합니다. 5월이 -98.20%로 급감한 것은 데이터가 5월 14일 하루치만 있기 때문입니다. 숫자만 보고 "매출 폭락"이라고 해석하지 않도록, **기간이 온전한지** 먼저 확인하는 습관을 들입니다.

8. 7번 결과를 CSV로 저장합니다.

✅ **태스크 완료**: 월 누계와 전월 대비 성장률 데이터세트를 만들었습니다.

## 태스크 4: 코랩으로 시각화

9. 교안 Drive에서 `CD7-3.7일이동평균선_시각화_수정본.ipynb`를 코랩으로 엽니다.
10. **① 한글 폰트 설치** 셀을 실행하고, 처음 설치했다면 **런타임 → 세션 다시 시작**을 클릭합니다.
11. **② 파일 불러오기**에서 `입력방식 = 업로드`로 5번 CSV를 올리고, **③** 셀은 비워 둔 채 실행해 날짜 열과 값 열을 자동으로 찾게 합니다(찾지 못하면 `sales_date`, `daily_total`을 입력).
12. **④ 이동평균선 시각화**를 실행해 원본(연한 파란색)과 7일 이동평균선(빨간색) 그래프를 확인합니다.
13. 같은 방법으로 `CD7-3.전월대비_성장률_LAG_시각화.ipynb`에 3번(일별) 결과 CSV를 올리면, 노트북이 월별로 집계해 SQL `LAG`와 pandas `shift(1)` 결과가 같은지 검증하고 성장률 막대그래프를 그립니다.

> [!NOTE] 확인 기준
>
> 이동평균선이 원본보다 매끄럽고, 성장률 노트북의 검증 메시지가 `✔ 일치`이며 2007-03의 성장률이 186.00%로 7번 결과와 같으면 성공입니다.

✅ **태스크 완료**: SQL로 만든 데이터세트를 전처리 없이 바로 시각화했습니다.

> [!TROUBLESHOOTING]
>
> | 증상 | 원인 | 확인·해결 |
> |---|---|---|
> | `column "payment.payment_date" must appear in the GROUP BY clause` | 윈도우 `ORDER BY`에 GROUP BY와 다른 식 사용 | GROUP BY 식과 똑같이 `payment_date::date` 또는 `TO_CHAR(...)` 사용 |
> | `division by zero` | 전월 값 0 | `NULLIF(전월, 0)` |
> | 그래프 한글이 □로 보임 | 폰트 설치 후 세션 재시작 안 함 | **런타임 → 세션 다시 시작** 후 ②부터 다시 |
> | 코랩에서 날짜 열을 못 찾음 | CSV 열 이름이 달라짐 | ③ 셀에 `sales_date` 등 열 이름 직접 입력 |

### 제출

| 항목 | 내용 |
|---|---|
| Pivot | 매장별 활성·비활성 고객 수 결과 |
| 이동평균 | 코랩 7일 이동평균선 그래프 이미지 |
| 성장률 | 7번 결과와 성장률 그래프, 5월 수치에 대한 해석 한 문장 |

## 리소스 정리

> [!WARNING]
> 실습이 끝나면 **반드시** RDS 인스턴스를 중지합니다. 다음 주차에도 사용하므로 삭제하지 않습니다.

### 태스크 1: 실습 객체 삭제

1. 아래 SQL을 실행합니다.

```sql
DROP TABLE IF EXISTS fact_rental, dim_film;
```

### 태스크 2: 인스턴스 중지

2. **RDS 콘솔 → 데이터베이스**에서 `cd-pg-1234`를 선택하고 [[작업]] → **일시적으로 중지**를 클릭합니다.
3. 상태가 **중지 중 → 중지됨**으로 바뀌는지 확인합니다.

✅ **리소스 정리 완료**: 7-1 스타 스키마 테이블을 지우고 인스턴스를 중지했습니다.

## 💡 핵심 포인트 정리

🔄
**Pivot은 CASE, Unpivot은 UNION ALL**
보고서용 가로 표와 분석용 세로 표를 SQL로 바로 만듭니다.

📈
**이동평균과 누계는 집계 + 윈도우**
`AVG(SUM(x)) OVER (ROWS BETWEEN 6 PRECEDING ...)`, `SUM(SUM(x)) OVER (PARTITION BY 월 ...)`

📉
**성장률은 LAG + NULLIF**
숫자를 해석하기 전에 기간이 온전한지부터 확인합니다.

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
| 태스크 1~3 | 셀 2: 각 쿼리를 `q()`로 실행해 DataFrame으로 받기 | 코랩 → RDS |
| 태스크 4 | 교안 노트북 `CD7-3` 두 개: ② 업로드 대신 위 DataFrame을 `df`에 넣고 ③부터 실행 | 코랩 |

> [!WARNING] 권한과 비용
>
> DB 암호는 코드에 쓰지 말고 **보안 비밀**에서 불러옵니다. 5432 포트를 `0.0.0.0/0`으로 열어 둔 채 두면 누구나 접속을 시도할 수 있으므로, 실습이 끝나면 인바운드 규칙을 **내 IP**로 되돌리고 인스턴스를 중지합니다.
>
> 교안 노트북은 CSV 업로드 방식이라 RDS 포트를 열 필요가 없습니다. pgAdmin에서 CSV를 내려받아 업로드하는 방법을 권장합니다.
