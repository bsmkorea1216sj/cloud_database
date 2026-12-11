---
title: '정규화'
week: 11
session: 2
awsServices:
  - Amazon RDS for PostgreSQL
learningObjectives:
  - 함수 종속성과 입력·수정·삭제 이상을 예를 들어 설명할 수 있습니다.
  - 주문 데이터를 1차·2차·3차 정규형으로 분해하고 SQL로 구현할 수 있습니다.
  - 보이스-코드 정규형과 4차 정규형이 필요한 상황을 설명할 수 있습니다.
---

> [!TIP]
> 개명했는데 예전 이름으로 우편이 오고, 담당자가 바뀌었는데 여전히 나에게 연락이 오는 일은 같은 데이터가 여러 곳에 **중복** 저장되어 한쪽만 고쳐졌기 때문입니다. **정규화**는 중복을 없애 이런 이상 현상을 구조적으로 막는 설계 방법입니다. 이 차시에서는 교안의 주문 데이터를 엑셀이 아닌 PostgreSQL 테이블로 만들어, 이상 현상을 SQL로 확인하고 정규형 단계별로 직접 분해합니다.

> [!DOWNLOAD]
> 사전 준비: RDS 인스턴스 `cd-pg-1234`. 이 차시는 `dvdrental` 안에 스키마 `norm`을 만들어 사용합니다. 교안 엑셀 `Erica11wk_2.정규화실습(제공용).xlsx`(Drive `클라우드데이터베이스 실습/11주차_2차시`)와 같은 데이터입니다.

> [!CONCEPT] 함수 종속성과 이상 현상
>
> 속성 X의 값이 정해지면 Y의 값이 하나로 정해질 때 **Y는 X에 함수 종속**(X → Y)이라고 하고, X를 **결정자**, Y를 **종속자**라고 합니다. 예: 주민등록번호 → (이름, 출생지, 주소).
>
> | 이상(anomaly) | 의미 |
> |---|---|
> | 입력 이상 | 원하지 않는 데이터까지 함께 넣어야만 입력 가능 |
> | 수정 이상 | 중복된 값 중 일부만 고쳐져 데이터가 서로 달라짐 |
> | 삭제 이상 | 한 행을 지우면 필요한 다른 정보까지 함께 사라짐 |
>
> | 정규형 | 제거하는 것 |
> |---|---|
> | 1NF | 반복 그룹(한 칸에 여러 값) |
> | 2NF | 부분 종속: 복합 식별자의 **일부**에만 종속된 속성 |
> | 3NF | 이행 종속: 식별자가 아닌 속성에 종속된 속성(A → B → C) |
> | BCNF | 식별자 후보끼리의 종속(모든 결정자가 후보키가 되도록) |
> | 4NF | 서로 무관한 다중값 종속 |
> | 5NF | 조인 종속 |

> [!ARCHITECTURE] 실습 아키텍처 다이어그램 - SQL 실습 환경
>
> ```
> [내 PC: pgAdmin 4 Query Tool] --TCP 5432--> [RDS PostgreSQL cd-pg-1234] --> dvdrental
> ```

## 실습 시작 전 · 계정과 콘솔 준비

교안 `11-2_정규화`를 보면서 진행합니다.

1. [AWS Management Console](https://console.aws.amazon.com/)에 로그인하고 리전이 **아시아 태평양(서울) ap-northeast-2**인지 확인합니다.
2. **RDS → 데이터베이스**에서 2-2에서 만든 `cd-pg-1234`의 상태를 확인합니다. **중지됨**이면 [[작업]] → **시작**을 클릭하고 **사용 가능**이 될 때까지 3~5분 기다립니다.
3. pgAdmin 4를 실행하고 `postgresqlLab` → **Databases → dvdrental**을 선택한 뒤 **Tools → Query Tool**을 엽니다.
4. Query Tool 탭 제목이 `dvdrental/postgres@postgresqlLab`인지 확인합니다. 접속이 안 되면 IP가 바뀐 경우가 많으므로 2-2 태스크 2의 28번 단계로 보안 그룹에 **내 IP**를 다시 추가합니다.

> [!NOTE] SQL 실행 방법
>
> Query Tool에서 여러 SQL을 적어 두고 실행할 문장만 드래그해 선택한 뒤 [[F5]]를 누르면 선택한 부분만 실행됩니다. 결과는 아래 **Data Output** 탭에 나옵니다.

## 태스크 1: 정규화 전 테이블과 이상 현상

1. 스키마를 만들고 교안 엑셀의 주문 데이터를 그대로 옮깁니다. 엑셀에서 병합된 칸(AB345의 두 번째 행)은 값을 채웠고, `----`는 NULL로 바꿨습니다. 날짜 `10.01`은 `2025-10-01`로 가정합니다.

```sql
CREATE SCHEMA norm;
SET search_path TO norm, public;

CREATE TABLE order_raw (
    order_no     TEXT,
    order_date   DATE,
    product_no   INT,
    product_name TEXT,
    stock_qty    INT,
    order_qty    INT,
    customer_no  INT,
    biz_no       TEXT,
    priority     INT,
    export_yn    CHAR(1)
);

INSERT INTO order_raw VALUES
('AB345','2025-10-01',1001,'모니터',1990,150,4520,'398201',1,'X'),
('AB345','2025-10-01',1007,'마우스',9702,300,4520,'398201',1,'X'),
('CA210','2025-10-02',1007,'마우스',9702,120,3280,'200212',8,'X'),
('CB230','2025-10-03',1007,'마우스',9702,690,2341,'563892',3,'X'),
('AD347','2025-10-04',1001,'모니터',1990,600,2341, NULL   ,3,'X'),
('CB231','2025-10-05',1201,'스피커',2108, 80,8320, NULL   ,2,'Y');
```

> [!NOTE] 왜 SET search_path?
>
> `SET search_path TO norm, public;`은 이 Query Tool 세션에서 스키마 이름을 생략하면 `norm`을 먼저 찾게 합니다. Query Tool을 새로 열면 다시 실행해야 합니다.

2. 이미 들어 있는 **이상 현상**을 SQL로 찾습니다.

```sql
-- 수정 이상: 같은 고객인데 사업자번호가 다름
SELECT customer_no, count(DISTINCT coalesce(biz_no, '(없음)')) AS biz_versions
FROM order_raw GROUP BY customer_no HAVING count(DISTINCT coalesce(biz_no, '(없음)')) > 1;

-- 마우스 재고를 15000으로 바꾸려면 몇 행을 고쳐야 하나?
SELECT count(*) FROM order_raw WHERE product_no = 1007;
```

> [!OUTPUT]
> ```
>  customer_no | biz_versions
> -------------+--------------
>         2341 |            2
>
>  count
> -------
>      3
> ```

> [!CONCEPT] 고객 2341의 사업자번호는 무엇이 맞을까?
>
> 같은 고객이 한 주문에서는 `563892`, 다른 주문에서는 값 없음으로 저장되어 있습니다. 교안 엑셀에서도 이 칸이 장마다 다르게 적혀 있습니다. 중복 저장된 데이터는 **어느 쪽이 맞는지 아무도 모르는 상태**가 됩니다. 이것이 수정 이상의 실제 모습입니다. 이 실습에서는 `563892`가 맞다고 정하고 진행합니다.

3. 삭제 이상을 확인합니다. 스피커를 주문한 CB231을 지우면 스피커 제품 정보도 사라집니다.

```sql
BEGIN;
DELETE FROM order_raw WHERE order_no = 'CB231';
SELECT DISTINCT product_no, product_name FROM order_raw;   -- 1201 스피커 없음
ROLLBACK;
```

✅ **태스크 완료**: 중복 저장된 테이블에서 수정·삭제 이상을 확인했습니다.

## 태스크 2: 1·2·3차 정규화

### 2.1 1NF: 반복 그룹 분리

4. 엑셀 원본은 한 주문 칸 안에 제품이 여러 개(반복 그룹) 들어 있었습니다. 주문 단위 정보와 주문 품목을 나눕니다. 주문 품목의 식별자는 **(주문번호, 제품번호)**입니다.

```sql
CREATE TABLE orders_1nf AS
SELECT DISTINCT order_no, order_date, customer_no,
       CASE WHEN customer_no = 2341 THEN '563892' ELSE biz_no END AS biz_no,
       priority, export_yn
FROM order_raw;
ALTER TABLE orders_1nf ADD PRIMARY KEY (order_no);

CREATE TABLE order_items_1nf AS
SELECT order_no, product_no, product_name, stock_qty, order_qty
FROM order_raw;
ALTER TABLE order_items_1nf ADD PRIMARY KEY (order_no, product_no);
```

> [!NOTE] 확인 기준
>
> `orders_1nf`는 5행(주문 5건), `order_items_1nf`는 6행입니다. 2번에서 정한 대로 고객 2341의 사업자번호를 통일해 두지 않으면 같은 주문번호가 2행 생겨 기본키 추가가 실패합니다.

### 2.2 2NF: 부분 종속 제거

5. `order_items_1nf`에서 `product_name`과 `stock_qty`는 식별자 (주문번호, 제품번호) 전체가 아니라 **제품번호에만** 종속됩니다(부분 종속). 제품 테이블로 분리합니다.

```sql
CREATE TABLE product AS
SELECT DISTINCT product_no, product_name, stock_qty FROM order_items_1nf;
ALTER TABLE product ADD PRIMARY KEY (product_no);

CREATE TABLE order_item AS
SELECT order_no, product_no, order_qty FROM order_items_1nf;
ALTER TABLE order_item ADD PRIMARY KEY (order_no, product_no);
```

### 2.3 3NF: 이행 종속 제거

6. `orders_1nf`에서 `biz_no`, `priority`, `export_yn`은 주문번호가 아니라 **고객번호**에 종속됩니다(주문번호 → 고객번호 → 사업자번호, 이행 종속). 고객 테이블로 분리합니다.

```sql
CREATE TABLE customer AS
SELECT DISTINCT customer_no, biz_no, priority, export_yn FROM orders_1nf;
ALTER TABLE customer ADD PRIMARY KEY (customer_no);

CREATE TABLE orders AS
SELECT order_no, order_date, customer_no FROM orders_1nf;
ALTER TABLE orders ADD PRIMARY KEY (order_no);

-- 관계(외래키) 연결
ALTER TABLE orders     ADD FOREIGN KEY (customer_no) REFERENCES customer (customer_no);
ALTER TABLE order_item ADD FOREIGN KEY (order_no)    REFERENCES orders (order_no);
ALTER TABLE order_item ADD FOREIGN KEY (product_no)  REFERENCES product (product_no);
```

> [!CONCEPT] 우선순위와 수출여부는 정말 고객의 속성일까?
>
> 교안은 이 둘을 고객에 종속된 것으로 봅니다. 하지만 업무에 따라 "주문마다 우선순위가 다르다"면 주문의 속성입니다. 함수 종속은 데이터 모양이 아니라 **업무 규칙**으로 정해지므로, 애매하면 현업 담당자에게 확인합니다. 같은 이유로 고객 2341의 `export_yn`이 주문마다 달랐다면 `customer` 기본키 추가가 실패했을 것입니다.

### 2.4 결과 확인

7. 분해한 4개 테이블을 조인해 원래 데이터를 되살릴 수 있는지(무손실 분해) 확인합니다.

```sql
SELECT o.order_no, o.order_date, p.product_no, p.product_name, p.stock_qty,
       oi.order_qty, c.customer_no, c.biz_no, c.priority, c.export_yn
FROM orders o
JOIN order_item oi ON o.order_no = oi.order_no
JOIN product p     ON oi.product_no = p.product_no
JOIN customer c    ON o.customer_no = c.customer_no
ORDER BY o.order_no, p.product_no;
```

8. 이상 현상이 사라졌는지 확인합니다.

```sql
UPDATE product SET stock_qty = 15000 WHERE product_no = 1007;   -- UPDATE 1 (한 행만)
INSERT INTO product VALUES (1300, '키보드', 500);              -- 주문 없이 제품 등록 가능
DELETE FROM order_item WHERE order_no = 'CB231';
DELETE FROM orders WHERE order_no = 'CB231';
SELECT * FROM product WHERE product_no = 1201;                  -- 스피커 정보 유지
```

> [!NOTE] 확인 기준
>
> 7번 결과가 6행이고 원본과 같은 값(고객 2341의 사업자번호만 통일됨)이면 무손실 분해입니다. 8번에서 마우스 재고는 **한 행만** 고치면 되고, 주문 없이도 제품을 등록할 수 있으며, 주문을 지워도 스피커 정보가 남습니다.

✅ **태스크 완료**: 주문 데이터를 3NF(고객·주문·주문 품목·제품)로 분해하고 이상 현상이 사라진 것을 확인했습니다.

## 태스크 3: BCNF와 4NF 살펴보기

### 3.1 보이스-코드 정규형

9. 납품 데이터에서는 (납품업체코드, 제품코드)와 (납품회사명, 제품코드)가 모두 식별자가 될 수 있습니다. 그런데 **납품업체코드 ↔ 납품회사명**이 서로를 결정하므로 회사명이 반복됩니다.

```sql
CREATE TABLE supply_raw (vendor_code TEXT, vendor_name TEXT, product_code TEXT, qty INT, unit_price INT);
INSERT INTO supply_raw VALUES
('A01','주)가나다','K001',10,20000), ('A01','주)가나다','K002',12,30000),
('A01','주)가나다','K003',12,35000), ('A02','카타파㈜','K004',3,100000),
('A02','카타파㈜','K005',7,27000);

-- BCNF 분해: 결정자(vendor_code)를 키로 하는 테이블 분리
CREATE TABLE vendor AS SELECT DISTINCT vendor_code, vendor_name FROM supply_raw;
CREATE TABLE supply AS SELECT vendor_code, product_code, qty, unit_price FROM supply_raw;
SELECT * FROM vendor;
```

### 3.2 4차 정규형

10. 사원의 **보유 기술**과 **지원 프로젝트**가 서로 무관한데 한 테이블에 두면, 기술 수 × 프로젝트 수만큼 조합 행이 생깁니다.

```sql
CREATE TABLE emp_skill_project (emp_no INT, skill TEXT, project TEXT);
INSERT INTO emp_skill_project
SELECT e.emp_no, s.skill, p.project
FROM (VALUES (10),(20)) e(emp_no)
JOIN (VALUES (10,'Modeling'),(10,'DBA'),(20,'DBA'),(20,'XML')) s(emp_no, skill) USING (emp_no)
JOIN (VALUES (10,'SI'),(10,'OO'),(10,'PA'),(20,'PA')) p(emp_no, project) USING (emp_no);

SELECT count(*) FROM emp_skill_project;   -- 2×3 + 2×1 = 8

-- 4NF 분해
CREATE TABLE emp_skill   AS SELECT DISTINCT emp_no, skill   FROM emp_skill_project;
CREATE TABLE emp_project AS SELECT DISTINCT emp_no, project FROM emp_skill_project;
SELECT (SELECT count(*) FROM emp_skill) AS skills, (SELECT count(*) FROM emp_project) AS projects;
```

> [!NOTE] 확인 기준
>
> 분해 전 8행이 분해 후 4행 + 4행이 됩니다. 사원 10이 기술을 하나 더 익히면, 분해 전에는 프로젝트 수(3)만큼 행을 넣어야 하지만 분해 후에는 `emp_skill`에 한 행만 넣으면 됩니다.

✅ **태스크 완료**: BCNF와 4NF가 해결하는 중복을 확인했습니다.

> [!NOTE] 정규화는 언제까지?
>
> 실무에서는 대부분 **3NF(필요하면 BCNF)**까지 정규화합니다. 그 이상은 드물고, 7-1의 OLAP처럼 조회 성능이 중요하면 일부러 **반정규화(denormalization)**하기도 합니다. 또한 실제 설계에서는 1NF → 2NF → 3NF 순서로 기계적으로 진행하기보다, 엔터티를 잘 나누면 처음부터 정규화된 구조가 나옵니다.

> [!TROUBLESHOOTING]
>
> | 증상 | 원인 | 확인·해결 |
> |---|---|---|
> | `relation "order_raw" does not exist` | 새 Query Tool에서 `search_path`가 초기화됨 | `SET search_path TO norm, public;` 다시 실행 |
> | `could not create unique index ... Key (customer_no)=(2341) is duplicated` | 같은 고객의 속성값이 행마다 다름 | 4번처럼 값을 하나로 통일한 뒤 분리 |
> | `SELECT * FROM customer`가 dvdrental 고객(599명) 대신 실습 고객 4명을 보여 줌 | `search_path`에서 `norm`이 먼저 검색됨 | dvdrental 테이블은 `public.customer`로 쓰거나 `RESET search_path;` |

### 제출

| 항목 | 내용 |
|---|---|
| 이상 현상 | 2번 결과와, 입력·수정·삭제 이상을 이 데이터로 한 문장씩 설명 |
| 3NF | 2.3 이후 4개 테이블의 구조(열과 키)와 7번 조인 결과 |
| 이상 제거 | 8번 실행 결과 |

## 리소스 정리

> [!WARNING]
> 실습이 끝나면 **반드시** RDS 인스턴스를 중지합니다. 다음 주차에도 사용하므로 삭제하지 않습니다.

### 태스크 1: 실습 객체 삭제

1. 아래 SQL을 실행합니다.

```sql
DROP SCHEMA IF EXISTS norm CASCADE;
RESET search_path;
```

### 태스크 2: 인스턴스 중지

2. **RDS 콘솔 → 데이터베이스**에서 `cd-pg-1234`를 선택하고 [[작업]] → **일시적으로 중지**를 클릭합니다.
3. 상태가 **중지 중 → 중지됨**으로 바뀌는지 확인합니다.

✅ **리소스 정리 완료**: norm 스키마을 지우고 인스턴스를 중지했습니다.

## 💡 핵심 포인트 정리

🧬
**함수 종속이 기준**
무엇이 무엇을 결정하는지(업무 규칙)를 보고 테이블을 나눕니다.

🪓
**1NF·2NF·3NF**
반복 그룹, 부분 종속, 이행 종속을 차례로 떼어 냅니다. 실무는 보통 3NF까지입니다.

🧾
**중복이 사라지면 이상도 사라진다**
한 사실은 한 곳에만 저장되어 수정은 한 번, 입력·삭제도 독립적으로 할 수 있습니다.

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
| 태스크 1~3 | 셀 2: SQL을 `conn.cursor().execute()`로 실행하고 `q()`로 결과 확인(테이블 이름 앞에 `norm.` 붙이기) | 코랩 → RDS |
| 정리 | 셀 3: `DROP SCHEMA norm CASCADE` | 코랩 → RDS |

> [!WARNING] 권한과 비용
>
> DB 암호는 코드에 쓰지 말고 **보안 비밀**에서 불러옵니다. 5432 포트를 `0.0.0.0/0`으로 열어 둔 채 두면 누구나 접속을 시도할 수 있으므로, 실습이 끝나면 인바운드 규칙을 **내 IP**로 되돌리고 인스턴스를 중지합니다.
