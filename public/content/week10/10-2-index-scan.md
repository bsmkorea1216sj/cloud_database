---
title: '인덱스와 조인 스캔 방식'
week: 10
session: 2
awsServices:
  - Amazon RDS for PostgreSQL
learningObjectives:
  - 인덱스의 원리와 B-tree·Hash·GiST·GIN·BRIN의 쓰임새를 구분할 수 있습니다.
  - EXPLAIN ANALYZE로 Seq Scan·Index Scan·Bitmap Scan·Index Only Scan을 확인할 수 있습니다.
  - 인덱스 추가 전후의 실행 계획과 시간을 비교할 수 있습니다.
  - Nested Loop·Hash·Merge 조인이 선택되는 조건을 설명할 수 있습니다.
---

> [!TIP]
> 책 뒤의 **찾아보기**가 있으면 원하는 단어를 처음부터 읽지 않고 바로 찾을 수 있습니다. 데이터베이스의 **인덱스**도 같습니다. 이 차시에서는 인덱스 종류와 스캔 방식을 정리하고, 10만 건 테이블로 인덱스 추가 전후의 실행 계획을 비교한 뒤, 플래너가 상황에 따라 고르는 세 가지 조인 방식을 확인합니다.

> [!DOWNLOAD]
> 사전 준비: RDS 인스턴스 `cd-pg-1234`와 `dvdrental`. 이 차시는 실습용 테이블 `ix_orders`(10만 건), `ix_customers`(1만 건)를 만듭니다. 교안 실습 파일은 Drive의 `클라우드데이터베이스 실습/10주차_2차시/인덱스 실습.sql`입니다.

> [!CONCEPT] 인덱스와 종류
>
> 인덱스는 특정 열의 값을 **정렬해 두고 각 값이 있는 행의 위치**를 함께 저장한 별도 자료구조입니다. 검색은 빨라지지만, 공간(테이블 크기의 10% 안팎 이상)이 더 들고 INSERT·UPDATE·DELETE 때마다 인덱스도 고쳐야 해서 쓰기는 느려집니다.
>
> | 종류 | 구조 | 잘 맞는 조건·데이터 | 생성 예 |
> |---|---|---|---|
> | B-tree(기본) | 균형 트리, 정렬 유지 | `=`, `<`, `>`, `BETWEEN`, `ORDER BY`. 숫자·날짜·문자열 | `CREATE INDEX ... ON customer (last_name);` |
> | Hash | 해시 함수 | `=`만(범위 불가). 이메일·ID 일치 검색 | `... USING hash (email);` |
> | GiST | 일반화 검색 트리 | 지리정보, 범위형, 다차원, 전문 검색 | `... USING gist (location);` |
> | GIN | 역인덱스 | 배열, JSONB, 전문 검색(값 안의 원소를 찾을 때) | `... USING gin (jsonb_data);` |
> | BRIN | 블록 범위별 최솟값·최댓값 | 시간순으로 쌓이는 거대한 로그 테이블, 매우 작은 인덱스 | `... USING brin (created_date);` |

> [!CONCEPT] 주요 스캔 방식
>
> | 스캔 | 동작 | 언제 선택되나 |
> |---|---|---|
> | Seq Scan | 테이블 전체를 처음부터 끝까지 읽음 | 인덱스가 없거나, 결과가 테이블의 큰 비율이거나, 테이블이 작을 때 |
> | Index Scan | 인덱스로 위치를 찾고 그 행을 테이블에서 하나씩 읽음 | 결과 행이 아주 적을 때 |
> | Bitmap Index Scan + Bitmap Heap Scan | 인덱스로 해당 페이지 목록(비트맵)을 만든 뒤 페이지 순서대로 한 번에 읽음. 여러 인덱스 조건을 AND/OR로 결합 가능 | 결과가 중간 정도일 때, 조건이 여러 개일 때 |
> | Index Only Scan | 필요한 열이 모두 인덱스에 있어 테이블을 읽지 않음 | SELECT·WHERE 열이 모두 인덱스 열일 때 |

> [!ARCHITECTURE] 실습 아키텍처 다이어그램 - SQL 실습 환경
>
> ```
> [내 PC: pgAdmin 4 Query Tool] --TCP 5432--> [RDS PostgreSQL cd-pg-1234] --> dvdrental
> ```

## 실습 시작 전 · 계정과 콘솔 준비

교안 `10-2_Postgresql 인덱스 및 조인 스캔방식`를 보면서 진행합니다.

1. [AWS Management Console](https://console.aws.amazon.com/)에 로그인하고 리전이 **아시아 태평양(서울) ap-northeast-2**인지 확인합니다.
2. **RDS → 데이터베이스**에서 2-2에서 만든 `cd-pg-1234`의 상태를 확인합니다. **중지됨**이면 [[작업]] → **시작**을 클릭하고 **사용 가능**이 될 때까지 3~5분 기다립니다.
3. pgAdmin 4를 실행하고 `postgresqlLab` → **Databases → dvdrental**을 선택한 뒤 **Tools → Query Tool**을 엽니다.
4. Query Tool 탭 제목이 `dvdrental/postgres@postgresqlLab`인지 확인합니다. 접속이 안 되면 IP가 바뀐 경우가 많으므로 2-2 태스크 2의 28번 단계로 보안 그룹에 **내 IP**를 다시 추가합니다.

> [!NOTE] SQL 실행 방법
>
> Query Tool에서 여러 SQL을 적어 두고 실행할 문장만 드래그해 선택한 뒤 [[F5]]를 누르면 선택한 부분만 실행됩니다. 결과는 아래 **Data Output** 탭에 나옵니다.

## 태스크 1: EXPLAIN 읽는 법

1. dvdrental의 `customer`로 실행 계획을 봅니다.

```sql
EXPLAIN SELECT * FROM customer WHERE last_name = 'Smith';
EXPLAIN ANALYZE SELECT * FROM customer WHERE customer_id = 5;
```

> [!OUTPUT]
> ```
> Index Scan using idx_last_name on customer  (cost=... rows=1 width=...)     ← 또는 Seq Scan on customer
>   Index Cond: ((last_name)::text = 'Smith'::text)
>
> Index Scan using customer_pkey on customer  (cost=... rows=1 width=...) (actual time=... rows=1 loops=1)
>   Index Cond: (customer_id = 5)
> Planning Time: ...
> Execution Time: ...
> ```

> [!NOTE] 확인 기준
>
> - `last_name`에는 dvdrental 기본 인덱스 `idx_last_name`이 있지만, 599행짜리 작은 테이블이라 플래너가 `Seq Scan`이나 `Index Scan` 중 더 싼 쪽을 고릅니다. 어느 쪽이 나왔는지 기록합니다.
> - `cost=시작..끝`은 플래너의 **예상 비용**(단위 없는 상대값), `rows`는 예상 행 수, `actual time`은 실제 시간(ms)입니다. 숫자는 환경마다 조금 다릅니다.
>
> | EXPLAIN 옵션 | 의미 |
> |---|---|
> | `ANALYZE` | 실제로 실행하고 실제 시간·행 수 표시(**UPDATE·DELETE에 쓰면 실제로 바뀜**) |
> | `BUFFERS` | 읽은 페이지 수(캐시 적중 `shared hit`, 디스크 `read`) |
> | `VERBOSE` | 출력 열 목록 표시 |
> | `FORMAT JSON` | JSON 등으로 출력(pgAdmin **Explain Analyze** 버튼은 그림으로 보여 줌) |

2. pgAdmin 툴바의 **Explain Analyze** 버튼([[Shift]]+[[F7]])으로 같은 쿼리를 실행하고, 아래 **Explain** 탭의 그래픽 계획을 확인합니다.

✅ **태스크 완료**: EXPLAIN 출력의 노드·비용·실제 시간을 읽었습니다.

## 태스크 2: 인덱스 추가 전후 비교

### 2.1 실습 테이블 만들기

3. 주문 10만 건(최근 365일), 고객 1만 명을 만듭니다.

```sql
CREATE TABLE ix_orders (
    order_id    INTEGER PRIMARY KEY,
    customer_id INTEGER,
    order_date  DATE,
    amount      DECIMAL(10,2)
);
CREATE TABLE ix_customers (
    customer_id   INTEGER PRIMARY KEY,
    customer_name VARCHAR(100),
    city          VARCHAR(50)
);

INSERT INTO ix_orders
SELECT i, (i % 10000) + 1, CURRENT_DATE - (i % 365), (random() * 1000)::DECIMAL(10,2)
FROM generate_series(1, 100000) AS s(i);

INSERT INTO ix_customers
SELECT i, 'Customer ' || i, 'City ' || (i % 100)
FROM generate_series(1, 10000) AS s(i);

ANALYZE ix_orders; ANALYZE ix_customers;
```

> [!IMPORTANT] 날짜 조건 주의
>
> 교안 스크립트의 `'2024-05-01' AND '2024-05-31'`은 스크립트를 만든 날 기준입니다. 주문 날짜가 **오늘부터 지난 365일**로 만들어지므로, 아래에서는 `CURRENT_DATE - 60`부터 `CURRENT_DATE - 30`까지(31일)로 바꿔 씁니다. 고정 날짜를 쓰면 0건이 나올 수 있습니다.

### 2.2 인덱스 없이

4. 기간 조건으로 주문과 고객을 조인합니다. 같은 쿼리를 3번 실행해 `Execution Time` 평균을 기록합니다.

```sql
EXPLAIN ANALYZE
SELECT o.order_id, o.amount, c.customer_name, c.city
FROM ix_orders o
JOIN ix_customers c ON o.customer_id = c.customer_id
WHERE o.order_date BETWEEN CURRENT_DATE - 60 AND CURRENT_DATE - 30;
```

> [!NOTE] 확인 기준
>
> `Seq Scan on ix_orders`와 `Rows Removed by Filter: 9만여 건`이 보입니다. 원하는 약 8,500건을 찾으려고 10만 건을 모두 읽은 것입니다.

### 2.3 날짜 인덱스 추가

5. `order_date`에 B-tree 인덱스를 만들고 4번 쿼리를 다시 3번 실행합니다.

```sql
CREATE INDEX idx_ix_orders_order_date ON ix_orders (order_date);
SELECT indexname, indexdef FROM pg_indexes WHERE tablename = 'ix_orders';
```

> [!OUTPUT]
> ```
> Hash Join  (...)
>   Hash Cond: (o.customer_id = c.customer_id)
>   ->  Bitmap Heap Scan on ix_orders o  (...)
>         Recheck Cond: ((order_date >= ...) AND (order_date <= ...))
>         Heap Blocks: exact=...
>         ->  Bitmap Index Scan on idx_ix_orders_order_date  (...)
>   ->  Hash  (...)
>         ->  Seq Scan on ix_customers c  (...)
> ```

> [!NOTE] 확인 기준
>
> `ix_orders` 쪽이 `Seq Scan`에서 **Bitmap Index Scan + Bitmap Heap Scan**으로 바뀌고 전체 `cost`의 끝값이 줄어듭니다. 결과가 전체의 8% 정도라 행 하나씩 찾는 Index Scan보다 페이지를 모아 읽는 Bitmap 방식이 선택됐습니다. `Heap Blocks`는 테이블에서 실제로 읽은 페이지 수입니다.

6. 조인 열 `customer_id`에도 인덱스를 추가하고 다시 실행합니다.

```sql
CREATE INDEX idx_ix_orders_customer_id ON ix_orders (customer_id);
```

> [!CONCEPT] 인덱스를 만들었는데 왜 계획이 그대로일까?
>
> 계획이 바뀌지 않는 것이 정상입니다. 고객 1만 명을 모두 해시 테이블로 만들어 8,500건과 맞춰 보는 **Hash Join**이 가장 싸기 때문에 `customer_id` 인덱스는 쓰이지 않습니다. 인덱스는 "만들면 빨라지는 것"이 아니라, 플래너가 **더 싸다고 판단할 때만** 쓰입니다. 쓰이지 않는 인덱스는 쓰기만 느리게 합니다.

### 2.4 Index Only Scan

7. 필요한 열이 모두 인덱스에 있으면 테이블을 읽지 않습니다.

```sql
VACUUM ix_orders;    -- 가시성 정보(visibility map) 갱신
EXPLAIN ANALYZE
SELECT order_date, count(*)
FROM ix_orders
WHERE order_date BETWEEN CURRENT_DATE - 7 AND CURRENT_DATE
GROUP BY order_date;
```

> [!NOTE] 확인 기준
>
> `Index Only Scan using idx_ix_orders_order_date`와 `Heap Fetches: 0`이 보이면 테이블을 전혀 읽지 않은 것입니다. `VACUUM`을 하지 않으면 최근 변경 행을 확인하려고 `Heap Fetches`가 생길 수 있습니다.

✅ **태스크 완료**: 인덱스 추가 전후의 스캔 방식·비용·시간을 비교했습니다.

## 태스크 3: 조인 방식 비교

> [!CONCEPT] 세 가지 조인 알고리즘
>
> | 조인 | 동작 | 유리한 상황 |
> |---|---|---|
> | Nested Loop | 바깥 테이블 행마다 안쪽 테이블을 (인덱스로) 찾음 | 한쪽 결과가 아주 적고, 안쪽에 인덱스가 있을 때 |
> | Hash Join | 작은 쪽으로 해시 테이블을 만들고 큰 쪽을 훑으며 맞춤 | 양쪽이 크고 `=` 조건일 때. `work_mem` 필요 |
> | Merge Join | 양쪽을 조인 키로 정렬한 뒤 지퍼처럼 맞춤 | 양쪽이 이미 정렬되어 있거나(인덱스) 결과가 정렬되어야 할 때 |

8. 고객 한 명의 주문만 찾습니다.

```sql
EXPLAIN ANALYZE
SELECT o.order_id, c.customer_name
FROM ix_orders o
JOIN ix_customers c ON o.customer_id = c.customer_id
WHERE c.customer_id = 123;
```

> [!NOTE] 확인 기준
>
> `Nested Loop` 아래에 `Index Scan using ix_customers_pkey`(고객 1명)와 `idx_ix_orders_customer_id`를 쓰는 스캔(주문 10건)이 보입니다. 6번에서 만든 인덱스가 여기서 쓰입니다.

9. 금액 조건으로 많은 주문을 조인합니다.

```sql
EXPLAIN ANALYZE
SELECT o.order_id, o.order_date, c.customer_name
FROM ix_orders o
JOIN ix_customers c ON o.customer_id = c.customer_id
WHERE o.amount > 900;
```

> [!NOTE] 확인 기준
>
> 약 1만 건이 나오고 `Hash Join`이 선택됩니다. `amount`에는 인덱스가 없어 `Seq Scan on ix_orders`입니다.

10. 결과를 조인 키 순서로 정렬해 달라고 하면 Merge Join이 선택될 수 있습니다.

```sql
EXPLAIN ANALYZE
SELECT o.order_id, c.customer_name
FROM ix_orders o
JOIN ix_customers c ON o.customer_id = c.customer_id
ORDER BY o.customer_id;
```

> [!NOTE] 확인 기준
>
> `Merge Join`과 함께 양쪽 입력이 `Index Scan`(이미 정렬된 인덱스) 또는 `Sort`로 준비됩니다. 환경에 따라 `Hash Join` + `Sort`가 나올 수도 있으며, 어느 쪽이 나왔는지와 그 이유를 기록합니다.

11. 도시 조건으로 고객을 거를 때 인덱스 전후를 비교합니다.

```sql
EXPLAIN ANALYZE
SELECT o.order_id, c.customer_name, c.city
FROM ix_orders o
JOIN ix_customers c ON o.customer_id = c.customer_id
WHERE c.city = 'City 10';

CREATE INDEX idx_ix_customers_city ON ix_customers (city);
-- 위 EXPLAIN ANALYZE를 다시 실행
```

> [!NOTE] 확인 기준
>
> 인덱스 전에는 `ix_customers`를 `Seq Scan`하고, 후에는 `Bitmap Index Scan on idx_ix_customers_city`로 고객 100명을 먼저 고른 뒤 주문과 조인합니다(조인 방식이 Nested Loop로 바뀔 수도 있음).

✅ **태스크 완료**: 결과 크기와 인덱스 유무에 따라 조인 방식이 바뀌는 것을 확인했습니다.

> [!TROUBLESHOOTING]
>
> | 증상 | 원인 | 확인·해결 |
> |---|---|---|
> | 인덱스를 만들었는데 계속 `Seq Scan` | 결과 비율이 크거나 테이블이 작음, 통계 오래됨 | `ANALYZE 테이블;` 후 재실행. 정상일 수 있음 |
> | 4번 결과가 0건 | 고정 날짜(`2024-05-...`) 사용 | `CURRENT_DATE - 60 ~ - 30` 사용 |
> | `relation "ix_orders" already exists` | 다시 실행 | `DROP TABLE IF EXISTS ix_orders, ix_customers;` |
> | 실행 시간이 매번 다름 | 캐시 상태 차이 | 3번 이상 실행해 평균, `BUFFERS`로 `shared hit/read` 확인 |
> | `WHERE lower(email) = ...`에서 인덱스 미사용 | 열에 함수를 씌움 | 식 인덱스 `CREATE INDEX ... ON t (lower(email));` |

### 제출

| 항목 | 내용 |
|---|---|
| 전후 비교 | 4번 쿼리의 인덱스 전·후 노드 종류, 전체 cost 끝값, 평균 Execution Time 표 |
| Index Only | 7번 계획의 `Index Only Scan`과 `Heap Fetches` |
| 조인 | 8·9·10번에서 선택된 조인 방식과 그 이유 한 줄씩 |

## 리소스 정리

> [!WARNING]
> 실습이 끝나면 **반드시** RDS 인스턴스를 중지합니다. 다음 주차에도 사용하므로 삭제하지 않습니다.

### 태스크 1: 실습 객체 삭제

1. 아래 SQL을 실행합니다.

```sql
DROP TABLE IF EXISTS ix_orders, ix_customers;   -- 인덱스도 함께 삭제됨
```

### 태스크 2: 인스턴스 중지

2. **RDS 콘솔 → 데이터베이스**에서 `cd-pg-1234`를 선택하고 [[작업]] → **일시적으로 중지**를 클릭합니다.
3. 상태가 **중지 중 → 중지됨**으로 바뀌는지 확인합니다.

✅ **리소스 정리 완료**: 실습 테이블을 지우고 인스턴스를 중지했습니다.

## 💡 핵심 포인트 정리

📇
**인덱스는 정렬된 찾아보기**
읽기는 빨라지지만 공간과 쓰기 비용이 듭니다. 조건에 맞는 종류(B-tree, GIN, BRIN 등)를 고릅니다.

🔎
**스캔 방식은 결과 비율로 결정**
아주 적으면 Index Scan, 중간이면 Bitmap, 많으면 Seq Scan, 인덱스만으로 되면 Index Only Scan.

🔗
**조인도 플래너가 고른다**
적은 쪽 + 인덱스는 Nested Loop, 큰 `=` 조인은 Hash, 정렬된 입력은 Merge Join.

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
| 태스크 1~3 | 셀 2: `q("EXPLAIN (ANALYZE, BUFFERS) ...")`로 계획을 DataFrame으로 받아 출력 | 코랩 → RDS |
| 태스크 2 | 셀 3: 같은 쿼리를 `time.perf_counter()`로 10회 실행해 인덱스 전후 평균 시간 비교 그래프 | 코랩 → RDS |
| 정리 | 셀 4: `DROP TABLE` | 코랩 → RDS |

> [!WARNING] 권한과 비용
>
> DB 암호는 코드에 쓰지 말고 **보안 비밀**에서 불러옵니다. 5432 포트를 `0.0.0.0/0`으로 열어 둔 채 두면 누구나 접속을 시도할 수 있으므로, 실습이 끝나면 인바운드 규칙을 **내 IP**로 되돌리고 인스턴스를 중지합니다.
