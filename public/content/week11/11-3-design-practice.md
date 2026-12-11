---
title: '데이터베이스 설계 실습'
week: 11
session: 3
awsServices:
  - Amazon RDS for PostgreSQL
learningObjectives:
  - 영수증·입력 양식 같은 실생활 자료에서 개체·속성·관계를 도출할 수 있습니다.
  - 도출한 개체를 정규화된 테이블로 설계하고 PostgreSQL에 구현할 수 있습니다.
  - 구현한 테이블에 실제 자료의 데이터를 넣어 원래 양식을 SQL로 다시 만들 수 있습니다.
---

> [!TIP]
> 데이터베이스 설계는 빈 종이에서 시작하지 않습니다. 업무에서 이미 쓰는 **영수증, 신청서, 상담 카드** 같은 양식에 필요한 데이터가 모두 들어 있습니다. 이 차시에서는 양식을 거꾸로 분해해 개체와 관계를 찾아내는 **역분석**을 합니다. 실습 1은 커피 전문점 영수증으로 함께 진행하고, 실습 2는 상담 카드로 각자 설계합니다.

> [!DOWNLOAD]
> 사전 준비: RDS 인스턴스 `cd-pg-1234`. 교안 자료 `커피전문점영수증.pdf`, `상담양식.pdf`(Drive `클라우드데이터베이스 실습/11주차_3차시`). 이 차시는 `dvdrental` 안에 스키마 `cafe`를 만들어 사용합니다.

> [!CONCEPT] 양식에서 개체를 찾는 방법
>
> | 단계 | 질문 | 영수증 예 |
> |---|---|---|
> | ① 명사 모으기 | 양식에 적힌 항목을 모두 나열 | 주문번호, 매장명, 상품명, 수량, 할인, 금액, 결제수단, 승인번호, 포인트… |
> | ② 묶기 | 같은 대상을 설명하는 항목끼리 묶기 | 매장(매장명, 사업자번호, 전화, 주소) |
> | ③ 식별자 찾기 | 각 묶음을 하나로 구분하는 값은? | 매장 → 매장 코드, 주문 → 주문번호 |
> | ④ 반복 찾기 | 한 양식 안에서 여러 번 나오는 묶음은? | 상품 줄(아메리카노 HOT 1, ICE 2) → 주문 상세 |
> | ⑤ 관계 정하기 | 묶음 사이 1:1, 1:N, N:M은? | 주문 1 : N 주문 상세, 메뉴 1 : N 주문 상세 |
> | ⑥ 계산값 구분 | 다른 값으로 계산되는 항목은? | 합계·부가세·과세 물품가액 → 저장 여부를 결정 |

> [!ARCHITECTURE] 실습 아키텍처 다이어그램 - SQL 실습 환경
>
> ```
> [내 PC: pgAdmin 4 Query Tool] --TCP 5432--> [RDS PostgreSQL cd-pg-1234] --> dvdrental
> ```

## 실습 시작 전 · 계정과 콘솔 준비

교안 `11-3_데이터베이스 설계실습`를 보면서 진행합니다.

1. [AWS Management Console](https://console.aws.amazon.com/)에 로그인하고 리전이 **아시아 태평양(서울) ap-northeast-2**인지 확인합니다.
2. **RDS → 데이터베이스**에서 2-2에서 만든 `cd-pg-1234`의 상태를 확인합니다. **중지됨**이면 [[작업]] → **시작**을 클릭하고 **사용 가능**이 될 때까지 3~5분 기다립니다.
3. pgAdmin 4를 실행하고 `postgresqlLab` → **Databases → dvdrental**을 선택한 뒤 **Tools → Query Tool**을 엽니다.
4. Query Tool 탭 제목이 `dvdrental/postgres@postgresqlLab`인지 확인합니다. 접속이 안 되면 IP가 바뀐 경우가 많으므로 2-2 태스크 2의 28번 단계로 보안 그룹에 **내 IP**를 다시 추가합니다.

> [!NOTE] SQL 실행 방법
>
> Query Tool에서 여러 SQL을 적어 두고 실행할 문장만 드래그해 선택한 뒤 [[F5]]를 누르면 선택한 부분만 실행됩니다. 결과는 아래 **Data Output** 탭에 나옵니다.

## 태스크 1: 영수증에서 개체·속성·관계 도출(실습 1)

1. `커피전문점영수증.pdf`를 열고 영수증에 적힌 항목을 모두 나열합니다.
2. 아래 표와 비교하며 빠진 항목이 없는지 확인합니다.

| 개체 | 속성(식별자는 밑줄) | 영수증의 근거 |
|---|---|---|
| 매장(store) | <u>매장코드</u>, 매장명, 사업자번호, 대표자, 전화, 주소 | 상단 매장 정보 |
| 주문(orders) | <u>주문ID</u>, 매장코드, 대기번호, 주문일시, POS 번호, 합계 | 대기번호, 일시, POS |
| 메뉴(menu) | <u>메뉴ID</u>, 메뉴명, 온도(HOT/ICE), 단가 | (HOT)아메리카노 1,500 |
| 주문 상세(order_item) | <u>주문ID, 줄번호</u>, 메뉴ID, 포장 여부, 수량, 할인, 금액 | 상품명·수량·할인·금액 줄(반복) |
| 결제(payment) | <u>결제ID</u>, 주문ID, 결제수단, 금액, 카드사, 승인번호, 할부 | 결제수단별 결제내역, 신용카드 매출전표 |
| 회원(member) | <u>회원ID</u>, 카드번호(마스킹), 가용 포인트, 스탬프 | 제휴카드 매출전표, 멤버십 적립 |

> [!CONCEPT] 합계와 부가세는 저장해야 할까?
>
> 합계(5,500)는 주문 상세 금액의 합, 과세 물품가액(5,000)과 부가세(500)는 합계를 1.1로 나눠 계산할 수 있으므로 원칙적으로 **저장하지 않아도 됩니다**(중복). 하지만 세금 계산 규칙이 바뀌어도 **발행 당시 금액**이 남아야 하는 영수증·회계 데이터는 일부러 저장하기도 합니다. 이런 판단이 반정규화입니다.

3. 관계를 정합니다.

| 관계 | 종류 | 이유 |
|---|---|---|
| 매장 – 주문 | 1 : N | 한 매장에서 여러 주문 |
| 주문 – 주문 상세 | 1 : N | 한 주문에 여러 상품 줄 |
| 메뉴 – 주문 상세 | 1 : N | 한 메뉴가 여러 주문에 등장 |
| 주문 – 결제 | 1 : N | 카드 + 포인트처럼 나눠 결제 가능 |
| 회원 – 주문 | 1 : N(선택) | 회원이 아닌 손님도 주문 가능 → 외래키 NULL 허용 |

4. [draw.io](https://app.diagrams.net/)나 종이에 6개 개체와 관계를 ER 다이어그램으로 그립니다.

✅ **태스크 완료**: 영수증에서 6개 개체와 관계를 도출했습니다.

## 태스크 2: 테이블로 구현하고 영수증 다시 만들기

5. 설계를 PostgreSQL 테이블로 만듭니다. 실제 영수증의 사업자번호·주소 같은 값은 넣지 않고 예시 값을 씁니다.

```sql
CREATE SCHEMA cafe;
SET search_path TO cafe, public;

CREATE TABLE store (
    store_id   SERIAL PRIMARY KEY,
    store_name VARCHAR(50) NOT NULL,
    biz_no     CHAR(12) UNIQUE,
    phone      VARCHAR(20),
    address    VARCHAR(200)
);
CREATE TABLE member (
    member_id  SERIAL PRIMARY KEY,
    card_no    VARCHAR(20) UNIQUE,
    points     INT DEFAULT 0 CHECK (points >= 0),
    stamps     INT DEFAULT 0
);
CREATE TABLE menu (
    menu_id    SERIAL PRIMARY KEY,
    menu_name  VARCHAR(50) NOT NULL,
    temp       VARCHAR(4) CHECK (temp IN ('HOT', 'ICE')),
    price      INT NOT NULL CHECK (price >= 0),
    UNIQUE (menu_name, temp)
);
CREATE TABLE orders (
    order_id   SERIAL PRIMARY KEY,
    store_id   INT NOT NULL REFERENCES store,
    member_id  INT REFERENCES member,          -- 비회원이면 NULL
    wait_no    INT,
    ordered_at TIMESTAMP NOT NULL DEFAULT now(),
    pos_no     INT
);
CREATE TABLE order_item (
    order_id   INT REFERENCES orders,
    line_no    INT,
    menu_id    INT NOT NULL REFERENCES menu,
    takeout    BOOLEAN DEFAULT false,
    qty        INT NOT NULL CHECK (qty > 0),
    discount   INT DEFAULT 0,
    amount     INT NOT NULL,
    PRIMARY KEY (order_id, line_no)
);
CREATE TABLE payment (
    payment_id SERIAL PRIMARY KEY,
    order_id   INT NOT NULL REFERENCES orders,
    method     VARCHAR(20) NOT NULL,           -- 카드, 현금, 포인트 등
    amount     INT NOT NULL,
    card_issuer VARCHAR(30),
    approval_no VARCHAR(20),
    paid_at    TIMESTAMP DEFAULT now()
);
```

6. 영수증 한 장 분량의 데이터를 넣습니다.

```sql
INSERT INTO store (store_name, biz_no, phone) VALUES ('예시점', '000-00-00000', '02-000-0000');
INSERT INTO member (card_no, points, stamps) VALUES ('0100000000', 384, 3);
INSERT INTO menu (menu_name, temp, price) VALUES ('아메리카노', 'HOT', 1500), ('아메리카노', 'ICE', 2000);

INSERT INTO orders (store_id, member_id, wait_no, ordered_at, pos_no)
VALUES (1, 1, 241, '2025-03-19 08:54', 2);
INSERT INTO order_item VALUES
  (1, 1, 1, true, 1, 0, 1500),
  (1, 2, 2, true, 2, 0, 4000);
INSERT INTO payment (order_id, method, amount, card_issuer, approval_no)
VALUES (1, '카드', 5500, '예시카드', '00000000');
```

7. 테이블을 조인해 영수증의 본문과 합계 부분을 SQL로 다시 만듭니다.

```sql
-- 상품 줄
SELECT oi.line_no,
       CASE WHEN oi.takeout THEN '[포장]' ELSE '' END || '(' || m.temp || ')' || m.menu_name AS 상품명,
       m.price AS 단가, oi.qty AS 수량, oi.discount AS 할인, oi.amount AS 금액
FROM order_item oi JOIN menu m USING (menu_id)
WHERE oi.order_id = 1
ORDER BY oi.line_no;

-- 합계·과세 물품가액·부가세(계산)
SELECT sum(amount)                       AS 합계,
       round(sum(amount) / 1.1)          AS 과세물품가액,
       sum(amount) - round(sum(amount) / 1.1) AS 부가세
FROM order_item WHERE order_id = 1;
```

> [!OUTPUT]
> ```
>  line_no |      상품명          | 단가 | 수량 | 할인 | 금액
> ---------+---------------------+------+------+------+------
>        1 | [포장](HOT)아메리카노 | 1500 |    1 |    0 | 1500
>        2 | [포장](ICE)아메리카노 | 2000 |    2 |    0 | 4000
>
>  합계 | 과세물품가액 | 부가세
> ------+-------------+-------
>  5500 |        5000 |   500
> ```

> [!NOTE] 확인 기준
>
> 영수증의 상품 줄, 합계 5,500, 과세 물품가액 5,000, 부가세 500과 같으면 설계가 영수증의 정보를 빠짐없이 담은 것입니다. 결제 금액 합(`SELECT sum(amount) FROM payment WHERE order_id = 1`)도 5,500이어야 합니다.

✅ **태스크 완료**: 설계한 테이블에 영수증 데이터를 넣고 SQL로 영수증을 다시 만들었습니다.

## 태스크 3: 상담 카드 설계(실습 2)

8. `상담양식.pdf`(유학원 상담 카드)를 열고 태스크 1과 같은 방법으로 개체·속성·관계를 도출합니다. 아래 질문을 실마리로 씁니다.

| 질문 | 생각해 볼 점 |
|---|---|
| 상담 카드의 주인공은? | 학생의 이름(한글·영문), 연락처, 이메일, 생년월일, 주소, 학력 |
| 한 학생이 상담을 여러 번 받으면? | 학생과 상담을 분리할지(1 : N), 상담 일자·교육 플래너·질문·상담 내용 |
| 체크박스가 여러 개 선택되면? | **유학 분야**(어학연수, 대학, 대학원…)를 한 칸에 여러 값으로 넣으면 1NF 위반 |
| 업무 진행 칸(초기 상담 → 학교 신청 → … → 비자 발급 → 완료)은? | 단계마다 날짜를 기록하려면 "진행 이력" 개체가 필요 |
| 교육 플래너는? | 상담 직원도 별도 개체로 관리할지 |

9. 도출한 개체를 ER 다이어그램으로 그리고, 핵심 테이블 3개 이상을 `CREATE TABLE`로 작성해 `cafe` 스키마에 만들어 봅니다(스키마 이름은 그대로 써도 됩니다).

> [!NOTE] 확인 기준
>
> 유학 분야처럼 **여러 개 선택**되는 항목이 별도 테이블(학생-분야 연결 테이블)로 분리되어 있고, 업무 진행 단계가 열 8개가 아니라 **(상담 ID, 단계, 처리일) 행**으로 설계되어 있는지 스스로 점검합니다. 단계 열을 8개 만들면 단계가 하나 추가될 때마다 테이블 구조를 바꿔야 합니다.

✅ **태스크 완료**: 상담 카드에서 개체와 관계를 도출하고 테이블로 구현했습니다.

> [!TROUBLESHOOTING]
>
> | 증상 | 원인 | 확인·해결 |
> |---|---|---|
> | `relation "orders" does not exist` | `search_path`가 초기화됨 | `SET search_path TO cafe, public;` |
> | `insert or update on table "order_item" violates foreign key constraint` | 부모 행(주문·메뉴)보다 먼저 입력 | 부모 → 자식 순서로 INSERT |
> | `new row ... violates check constraint "menu_temp_check"` | 온도에 `hot`처럼 소문자 입력 | `'HOT'`, `'ICE'`로 입력 |
> | 부가세가 1원 다름 | 반올림 방식 차이 | 실제 POS 규칙(버림·반올림)에 맞춰 `floor`/`round` 선택 |

### 제출

| 항목 | 내용 |
|---|---|
| 실습 1 | 영수증 ERD와 7번 SQL 결과 |
| 실습 2 | 상담 카드 ERD(개체·속성·관계·식별자 표시)와 `CREATE TABLE` 3개 이상 |
| 설명 | 실습 2에서 1NF를 지키려고 분리한 항목과 그 이유 |

## 리소스 정리

> [!WARNING]
> 실습이 끝나면 **반드시** RDS 인스턴스를 중지합니다. 다음 주차에도 사용하므로 삭제하지 않습니다.

### 태스크 1: 실습 객체 삭제

1. 아래 SQL을 실행합니다.

```sql
DROP SCHEMA IF EXISTS cafe CASCADE;
RESET search_path;
```

### 태스크 2: 인스턴스 중지

2. **RDS 콘솔 → 데이터베이스**에서 `cd-pg-1234`를 선택하고 [[작업]] → **일시적으로 중지**를 클릭합니다.
3. 상태가 **중지 중 → 중지됨**으로 바뀌는지 확인합니다.

✅ **리소스 정리 완료**: cafe 스키마을 지우고 인스턴스를 중지했습니다.

## 💡 핵심 포인트 정리

🧾
**양식이 곧 요구사항**
영수증·신청서·상담 카드에 필요한 데이터가 모두 들어 있습니다.

🔍
**명사 모으기 → 묶기 → 식별자 → 반복 → 관계**
반복되는 묶음은 상세 테이블로, 여러 개 선택은 연결 테이블로 분리합니다.

🧮
**계산값은 판단해서**
합계·세금처럼 계산 가능한 값은 원칙적으로 저장하지 않지만, 증빙이 필요하면 저장합니다.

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
| 태스크 2 | 셀 2: DDL·INSERT 실행 후 7번 쿼리를 `q()`로 출력(테이블 이름 앞에 `cafe.`) | 코랩 → RDS |
| 태스크 3 | 셀 3: 상담 카드 DDL 실행과 `information_schema.columns`로 구조 확인 | 코랩 → RDS |
| 정리 | 셀 4: `DROP SCHEMA cafe CASCADE` | 코랩 → RDS |

> [!WARNING] 권한과 비용
>
> DB 암호는 코드에 쓰지 말고 **보안 비밀**에서 불러옵니다. 5432 포트를 `0.0.0.0/0`으로 열어 둔 채 두면 누구나 접속을 시도할 수 있으므로, 실습이 끝나면 인바운드 규칙을 **내 IP**로 되돌리고 인스턴스를 중지합니다.
