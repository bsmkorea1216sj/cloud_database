---
title: '설계 실습 3: 논리적·물리적 모델링'
week: 12
session: 3
awsServices:
  - Amazon RDS for PostgreSQL
learningObjectives:
  - 개념 모델을 기본키·외래키·제약조건을 갖춘 릴레이션 스키마로 변환할 수 있습니다.
  - PostgreSQL DDL로 쇼핑몰 테이블을 만들고 주문 트랜잭션을 실행할 수 있습니다.
  - 인덱스·fillfactor·파티셔닝·클러스터링 같은 물리적 설계 요소를 적용할 수 있습니다.
---

> [!TIP]
> 12-2의 ER 다이어그램을 실제 PostgreSQL 테이블로 만드는 마지막 단계입니다. **논리적 모델링**에서는 엔티티를 테이블로, 관계를 외래키로, 업무 규칙을 제약조건으로 바꾸고, **물리적 모델링**에서는 인덱스·저장 옵션·파티셔닝을 더해 성능을 준비합니다. 마지막으로 9-1에서 배운 트랜잭션으로 주문 한 건을 처리해 설계를 검증합니다. 교안 `12-3_논리적물리적모델링`과 실습 파일 `12-1테이블 생성.txt`를 함께 봅니다.

> [!DOWNLOAD]
> 사전 준비: RDS 인스턴스 `cd-pg-1234`, 12-2의 ER 다이어그램. 이 차시는 `dvdrental` 안에 스키마 `shop`을 만들어 사용합니다.

> [!NOTE] 3주 연속 시나리오
>
> 12주차 세 차시는 하나의 **여성 의류 온라인 쇼핑몰** 시나리오로 이어집니다. 12-1에서 요구사항 명세서를, 12-2에서 ER 다이어그램과 CRUD 매트릭스를, 12-3에서 PostgreSQL 테이블과 트랜잭션을 만듭니다. 앞 차시 산출물을 다음 차시에 그대로 쓰므로 파일을 잘 보관합니다.

> [!CONCEPT] 개념 → 논리 변환 규칙
>
> | 개념 모델 | 논리 모델(관계형) |
> |---|---|
> | 엔티티 | 테이블 |
> | 식별자 | 기본키(PK) |
> | 1 : N 관계 | N 쪽 테이블에 1 쪽의 PK를 외래키(FK)로 |
> | 1 : 1 관계 | 한쪽에 FK + `UNIQUE` |
> | N : M 관계 | 두 PK를 FK로 가진 연결 테이블(복합 PK) |
> | 필수 참여 | FK에 `NOT NULL` |
> | 업무 규칙(평점 1~5, 재고 ≥ 0) | `CHECK` |

> [!ARCHITECTURE] 실습 아키텍처 다이어그램 - SQL 실습 환경
>
> ```
> [내 PC: pgAdmin 4 Query Tool] --TCP 5432--> [RDS PostgreSQL cd-pg-1234] --> dvdrental
> ```

## 실습 시작 전 · 계정과 콘솔 준비

교안 `12-3_논리적물리적모델링`를 보면서 진행합니다.

1. [AWS Management Console](https://console.aws.amazon.com/)에 로그인하고 리전이 **아시아 태평양(서울) ap-northeast-2**인지 확인합니다.
2. **RDS → 데이터베이스**에서 2-2에서 만든 `cd-pg-1234`의 상태를 확인합니다. **중지됨**이면 [[작업]] → **시작**을 클릭하고 **사용 가능**이 될 때까지 3~5분 기다립니다.
3. pgAdmin 4를 실행하고 `postgresqlLab` → **Databases → dvdrental**을 선택한 뒤 **Tools → Query Tool**을 엽니다.
4. Query Tool 탭 제목이 `dvdrental/postgres@postgresqlLab`인지 확인합니다. 접속이 안 되면 IP가 바뀐 경우가 많으므로 2-2 태스크 2의 28번 단계로 보안 그룹에 **내 IP**를 다시 추가합니다.

> [!NOTE] SQL 실행 방법
>
> Query Tool에서 여러 SQL을 적어 두고 실행할 문장만 드래그해 선택한 뒤 [[F5]]를 누르면 선택한 부분만 실행됩니다. 결과는 아래 **Data Output** 탭에 나옵니다.

## 태스크 1: 논리적 모델 → 테이블 만들기

1. 스키마를 만들고 교안 `12-1테이블 생성.txt`의 테이블을 만듭니다. 교안 스크립트에서 두 가지를 고쳤습니다. `Payments`가 두 번 들어 있던 것을 한 번으로 줄였고, 전화번호는 하이픈을 포함하면 13자이므로 `VARCHAR(13)`으로 늘렸습니다. 재고에는 `CHECK (stock >= 0)`을 더했습니다.

```sql
CREATE SCHEMA shop;
SET search_path TO shop, public;

CREATE TABLE customers (
    customer_id   SERIAL PRIMARY KEY,
    name          VARCHAR(100) NOT NULL,
    email         VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(256) NOT NULL,          -- 해시만 저장
    phone         VARCHAR(13),                    -- 010-1234-5678
    address       VARCHAR(255),
    signup_date   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    membership    VARCHAR(50) DEFAULT '일반',
    points        INTEGER DEFAULT 0
);

CREATE TABLE products (
    product_id    SERIAL PRIMARY KEY,
    product_name  VARCHAR(150) NOT NULL,
    category      VARCHAR(100) NOT NULL,
    price         NUMERIC(10,2) NOT NULL CHECK (price >= 0),
    description   TEXT,
    image_url     TEXT,
    size          VARCHAR(50),
    color         VARCHAR(50),
    stock         INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
    register_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE orders (
    order_id     SERIAL PRIMARY KEY,
    customer_id  INTEGER NOT NULL REFERENCES customers(customer_id),
    order_date   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    order_status VARCHAR(50) NOT NULL,            -- 처리중, 취소, 배송중, 완료
    total_amount NUMERIC(10,2) NOT NULL,
    ship_address VARCHAR(255) NOT NULL
);

CREATE TABLE order_details (
    order_id   INTEGER NOT NULL REFERENCES orders(order_id),
    product_id INTEGER NOT NULL REFERENCES products(product_id),
    quantity   INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
    unit_price NUMERIC(10,2) NOT NULL,
    PRIMARY KEY (order_id, product_id)
);

CREATE TABLE payments (
    payment_id     SERIAL PRIMARY KEY,
    order_id       INTEGER UNIQUE NOT NULL REFERENCES orders(order_id),   -- 1:1
    payment_date   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    amount         NUMERIC(10,2) NOT NULL,
    payment_method VARCHAR(50) NOT NULL,
    auth_code      VARCHAR(100)
);

CREATE TABLE deliveries (
    delivery_id     SERIAL PRIMARY KEY,
    order_id        INTEGER UNIQUE NOT NULL REFERENCES orders(order_id), -- 1:0..1
    start_date      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expected_date   TIMESTAMP,
    delivery_status VARCHAR(50) NOT NULL DEFAULT '준비중',
    tracking_no     VARCHAR(100)
);

CREATE TABLE reviews (
    review_id   SERIAL PRIMARY KEY,
    product_id  INTEGER NOT NULL REFERENCES products(product_id),
    customer_id INTEGER NOT NULL REFERENCES customers(customer_id),
    rating      INTEGER CHECK (rating BETWEEN 1 AND 5),
    review_text TEXT,
    review_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

2. pgAdmin 트리에서 `dvdrental → Schemas`를 **Refresh**하고 `shop`을 마우스 오른쪽 버튼으로 클릭한 뒤 **ERD For Schema**(버전에 따라 `dvdrental`의 **ERD For Database**)를 열어 12-2의 IE 다이어그램과 비교합니다.

> [!NOTE] 확인 기준
>
> 7개 테이블과 외래키 선 7개가 보이고, `payments`·`deliveries`의 `order_id` 옆에 UNIQUE 표시가 있어 1:1이 표현됩니다.

✅ **태스크 완료**: 개념 모델을 7개 테이블과 제약조건으로 구현했습니다.

## 태스크 2: 샘플 데이터와 주문 트랜잭션

3. 고객·상품 샘플을 넣습니다(비밀번호는 실제 해시 대신 예시 문자열).

```sql
INSERT INTO customers (name, email, password_hash, phone) VALUES
  ('김하늘', 'sky@example.com',  'hash-placeholder-1', '010-0000-0001'),
  ('이바다', 'sea@example.com',  'hash-placeholder-2', '010-0000-0002');

INSERT INTO products (product_name, category, price, size, color, stock) VALUES
  ('린넨 셔츠',   '상의',  39000, 'M', '화이트', 20),
  ('와이드 팬츠', '하의',  45000, 'S', '베이지', 10),
  ('니트 가디건', '아우터', 59000, 'F', '그레이',  5);
```

4. 12-2 태스크 3의 다섯 단계를 하나의 트랜잭션으로 실행합니다. 김하늘이 셔츠 2장, 팬츠 1장을 주문합니다.

```sql
BEGIN;
  INSERT INTO orders (customer_id, order_status, total_amount, ship_address)
  VALUES (1, '처리중', 123000, '서울시 예시구 예시로 1')
  RETURNING order_id;                                         -- 1

  INSERT INTO order_details (order_id, product_id, quantity, unit_price)
  SELECT 1, product_id, q, price
  FROM products JOIN (VALUES (1, 2), (2, 1)) v(pid, q) ON product_id = pid;

  UPDATE products p SET stock = stock - od.quantity
  FROM order_details od
  WHERE od.order_id = 1 AND od.product_id = p.product_id;

  INSERT INTO payments (order_id, amount, payment_method, auth_code)
  VALUES (1, 123000, '신용카드', 'AUTH-0001');

  INSERT INTO deliveries (order_id) VALUES (1);              -- 상태 기본값 '준비중'
COMMIT;
```

5. 재고가 부족한 주문은 `CHECK (stock >= 0)` 때문에 전체가 취소되는지 확인합니다.

```sql
BEGIN;
  INSERT INTO orders (customer_id, order_status, total_amount, ship_address)
  VALUES (2, '처리중', 590000, '부산시 예시구 예시로 2');
  INSERT INTO order_details VALUES (currval('orders_order_id_seq'), 3, 10, 59000);
  UPDATE products SET stock = stock - 10 WHERE product_id = 3;   -- 재고 5 → -5: 오류
COMMIT;                                                          -- 결과는 ROLLBACK

SELECT order_id, order_status FROM orders;                       -- 주문 1만
SELECT product_id, stock FROM products ORDER BY 1;               -- 18, 9, 5
```

> [!OUTPUT]
> ```
> ERROR:  new row for relation "products" violates check constraint "products_stock_check"
> ```

6. 주문 내역을 조인해 확인합니다.

```sql
SELECT o.order_id, c.name, p.product_name, od.quantity, od.unit_price,
       pay.amount, d.delivery_status
FROM orders o
JOIN customers c      ON c.customer_id = o.customer_id
JOIN order_details od ON od.order_id = o.order_id
JOIN products p       ON p.product_id = od.product_id
JOIN payments pay     ON pay.order_id = o.order_id
LEFT JOIN deliveries d ON d.order_id = o.order_id;
```

> [!NOTE] 확인 기준
>
> 주문 1의 두 줄(셔츠 2 × 39000, 팬츠 1 × 45000), 결제 123000, 배송 상태 `준비중`이 보입니다. 상세 금액 합(`2×39000 + 45000 = 123000`)과 `total_amount`가 같습니다. 5번의 실패한 주문은 어디에도 남지 않았습니다.

✅ **태스크 완료**: 설계한 테이블로 주문 트랜잭션을 처리하고 제약조건이 데이터를 지키는 것을 확인했습니다.

## 태스크 3: 물리적 모델링

### 3.1 인덱스와 fillfactor

7. 자주 검색하거나 조인하는 열에 인덱스를 만들고, 자주 수정되는 테이블에는 `fillfactor`를 지정합니다.

```sql
CREATE INDEX idx_orders_customer   ON orders (customer_id);       -- 고객별 주문 조회
CREATE INDEX idx_orders_status     ON orders (order_status);      -- 상태별 모니터링
CREATE INDEX idx_products_category ON products (category);        -- 카테고리 검색
CREATE INDEX idx_reviews_product   ON reviews (product_id);       -- 상품별 리뷰
CREATE INDEX idx_deliveries_status ON deliveries (delivery_status);

-- 주문 상태가 자주 바뀌므로 페이지에 10% 여유 공간을 남김
ALTER TABLE orders SET (fillfactor = 90);
SELECT relname, reloptions FROM pg_class WHERE relname = 'orders' AND relnamespace = 'shop'::regnamespace;
```

> [!CONCEPT] fillfactor는 왜 쓸까?
>
> PostgreSQL은 UPDATE할 때 새 행 버전을 만듭니다(10-1의 MVCC). 같은 페이지에 빈 공간이 있으면 인덱스를 고치지 않고 그 페이지 안에 새 버전을 넣을 수 있어(HOT update) 빠릅니다. `fillfactor = 90`은 INSERT 때 페이지를 90%까지만 채워 이런 여유를 남깁니다. 기존 데이터에는 다시 쓸 때부터 적용됩니다. 대신 저장 공간은 조금 더 듭니다.

> [!NOTE] 외래키 열에도 인덱스가 필요할까?
>
> PostgreSQL은 기본키·UNIQUE에는 인덱스를 자동으로 만들지만 **외래키 열에는 만들지 않습니다.** `orders.customer_id`처럼 조인·삭제 확인에 자주 쓰이는 외래키 열에는 직접 인덱스를 만듭니다. `order_details`는 복합 기본키 `(order_id, product_id)`의 인덱스가 `order_id` 조회를 이미 처리합니다.

### 3.2 파티셔닝

8. 주문처럼 계속 쌓이는 테이블은 날짜로 나눠 관리할 수 있습니다. 구조를 보기 위해 별도 테이블로 연습합니다.

```sql
CREATE TABLE orders_part (
    order_id    BIGINT,
    customer_id INTEGER,
    order_date  DATE NOT NULL,
    total_amount NUMERIC(10,2),
    PRIMARY KEY (order_id, order_date)             -- 파티션 키를 PK에 포함
) PARTITION BY RANGE (order_date);

CREATE TABLE orders_2025 PARTITION OF orders_part FOR VALUES FROM ('2025-01-01') TO ('2026-01-01');
CREATE TABLE orders_2026 PARTITION OF orders_part FOR VALUES FROM ('2026-01-01') TO ('2027-01-01');

INSERT INTO orders_part
SELECT g, 1 + g % 2, DATE '2025-01-01' + (g % 700), 10000
FROM generate_series(1, 1400) g;

SELECT tableoid::regclass AS partition, count(*) FROM orders_part GROUP BY 1;
EXPLAIN SELECT * FROM orders_part WHERE order_date >= '2026-03-01';
```

> [!NOTE] 확인 기준
>
> 행이 두 파티션에 나뉘어 들어가고, 2026년 조건의 `EXPLAIN`에는 `orders_2026`만 나옵니다(**파티션 프루닝**). 오래된 연도는 `DROP TABLE orders_2025`처럼 통째로 지울 수 있어 대량 DELETE보다 빠릅니다. 2027년 데이터가 들어오기 전에 파티션을 미리 만들어야 합니다.

### 3.3 클러스터링과 테이블스페이스

9. 이메일 순서로 테이블을 물리적으로 재정렬해 봅니다.

```sql
CREATE INDEX idx_customers_email_c ON customers (email);
CLUSTER customers USING idx_customers_email_c;
ANALYZE customers;
```

> [!NOTE] RDS와 테이블스페이스
>
> 교안의 `CREATE TABLESPACE fastspace LOCATION '/mnt/fast_ssd'`는 서버 디스크 경로를 직접 지정하는 방법입니다. RDS는 OS 파일 시스템에 접근할 수 없고 스토리지가 하나의 볼륨이라 테이블스페이스로 I/O를 나눌 수 없으므로 이 실습에서는 생략합니다. RDS에서는 스토리지 유형(gp3, io2)과 IOPS를 조정합니다. `CLUSTER`는 한 번만 정렬하며 이후 INSERT는 순서를 지키지 않고, 실행 중 테이블을 잠그므로 운영 중에는 주의합니다.

✅ **태스크 완료**: 인덱스·fillfactor·파티셔닝·클러스터링을 적용했습니다.

> [!TROUBLESHOOTING]
>
> | 증상 | 원인 | 확인·해결 |
> |---|---|---|
> | `relation "orders" already exists` | 9-1의 `public.orders`가 남아 있고 `search_path` 미설정 | `SET search_path TO shop, public;` 확인 |
> | `unique constraint on partitioned table must include all partitioning columns` | PK에 `order_date` 없음 | `PRIMARY KEY (order_id, order_date)` |
> | `no partition of relation "orders_part" found for row` | 범위 밖 날짜 | 해당 연도 파티션 추가 또는 `DEFAULT` 파티션 생성 |
> | 4번 상세 INSERT가 0행 | 상품 ID가 다름(재실행으로 시퀀스 증가) | `SELECT product_id FROM products`로 확인 후 값 수정 |

### 제출

| 항목 | 내용 |
|---|---|
| 논리 모델 | `shop` 스키마 ERD 캡처와 12-2 IE 다이어그램의 차이(있다면) |
| 트랜잭션 | 4·5번 실행 결과와 6번 조인 결과 |
| 물리 모델 | 7번 인덱스 목록(`pg_indexes`), 8번 파티션별 행 수와 EXPLAIN |
| 회고 | 요구사항(12-1) 중 이번 설계에 반영하지 못한 것 1개와 반영 방법 |

## 리소스 정리

> [!WARNING]
> 실습이 끝나면 **반드시** RDS 인스턴스를 중지합니다. 다음 주차에도 사용하므로 삭제하지 않습니다.

### 태스크 1: 실습 객체 삭제

1. 아래 SQL을 실행합니다.

```sql
DROP SCHEMA IF EXISTS shop CASCADE;
RESET search_path;
```

### 태스크 2: 인스턴스 중지

2. **RDS 콘솔 → 데이터베이스**에서 `cd-pg-1234`를 선택하고 [[작업]] → **일시적으로 중지**를 클릭합니다.
3. 상태가 **중지 중 → 중지됨**으로 바뀌는지 확인합니다.

✅ **리소스 정리 완료**: shop 스키마을 지우고 인스턴스를 중지했습니다.

## 💡 핵심 포인트 정리

🔁
**관계는 외래키로, 규칙은 제약조건으로**
1:N은 FK, 1:1은 FK + UNIQUE, N:M은 연결 테이블, 업무 규칙은 CHECK입니다.

🧪
**트랜잭션으로 설계 검증**
주문 한 건을 끝까지 처리해 보면 빠진 열과 잘못된 제약이 드러납니다.

⚙️
**물리 설계는 사용 패턴에 맞춰**
조회 열에 인덱스, 잦은 수정엔 fillfactor, 쌓이는 데이터엔 파티셔닝을 씁니다.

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
| 태스크 1 | 셀 2: DDL 전체를 한 번에 `execute()` | 코랩 → RDS |
| 태스크 2 | 셀 3: `conn.autocommit = False`로 바꾸고 4·5번 실행 후 `conn.commit()`/`conn.rollback()` | 코랩 → RDS |
| 태스크 3 | 셀 4: 인덱스·파티션 생성과 `q("EXPLAIN ...")` | 코랩 → RDS |
| 정리 | 셀 5: `DROP SCHEMA shop CASCADE` | 코랩 → RDS |

> [!WARNING] 권한과 비용
>
> DB 암호는 코드에 쓰지 말고 **보안 비밀**에서 불러옵니다. 5432 포트를 `0.0.0.0/0`으로 열어 둔 채 두면 누구나 접속을 시도할 수 있으므로, 실습이 끝나면 인바운드 규칙을 **내 IP**로 되돌리고 인스턴스를 중지합니다.
