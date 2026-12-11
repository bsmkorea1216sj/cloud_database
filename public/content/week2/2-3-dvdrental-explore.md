---
title: '실습 데이터베이스 살펴보기'
week: 2
session: 3
awsServices:
  - Amazon RDS for PostgreSQL
learningObjectives:
  - dvdrental DB의 주요 테이블과 역할을 설명할 수 있습니다.
  - pgAdmin 4로 테이블·컬럼·관계를 탐색할 수 있습니다.
  - SQL로 데이터 건수와 샘플 데이터를 확인할 수 있습니다.
---

> [!TIP]
> 처음 보는 데이터베이스를 받았을 때 가장 먼저 할 일은 **구조 파악**입니다. 이 실습에서는 2-2에서 복원한 **dvdrental** DB의 테이블·뷰·관계(ERD)를 pgAdmin 4와 SQL로 탐색하고, 탐색 결과를 문서로 정리합니다.

> [!DOWNLOAD]
> 사전 준비: 2-2에서 만든 RDS 인스턴스 `cd-pg-1234`와 복원한 `dvdrental` 데이터베이스

> [!CONCEPT] DVD Rental 데이터베이스
>
> **dvdrental**은 PostgreSQL 학습용 샘플 DB로, DVD 대여점의 업무 흐름(재고 → 대여 → 결제)을 담고 있습니다. 테이블 15개, 뷰 7개와 함수·시퀀스·트리거로 구성됩니다.
>
> | 업무 영역 | 테이블 |
> |---|---|
> | 영화 | `film`, `language`, `category`, `film_category`, `actor`, `film_actor` |
> | 재고·매장 | `inventory`, `store`, `staff` |
> | 고객 | `customer`, `address`, `city`, `country` |
> | 거래 | `rental`, `payment` |

> [!ARCHITECTURE] 실습 아키텍처 다이어그램 - dvdrental 업무 흐름
>
> ```
> film ──< inventory >── store ──< staff
>   │          │
>   │          └──< rental >── customer ── address ── city ── country
>   │                  │
>   │                  └──< payment
>   ├──< film_actor >── actor
>   └──< film_category >── category
> (──< 는 1:N 관계, film_actor·film_category는 N:M 연결 테이블)
> ```

## 실습 시작 전 · 계정과 콘솔 준비

교안 `02-3_실습데이터베이스_살펴보기`를 보면서 진행합니다.

1. [AWS Management Console](https://console.aws.amazon.com/) → **RDS → 데이터베이스**에서 `cd-pg-1234`의 상태를 확인합니다.
2. 상태가 **중지됨**이면 [[작업]] → **시작**을 클릭하고 **사용 가능**이 될 때까지 기다립니다(3~5분).
3. pgAdmin 4를 실행하고 `postgresqlLab` → **Databases → dvdrental**을 펼칩니다. 접속이 안 되면 2-2의 문제 해결 표를 봅니다(IP가 바뀌었을 가능성이 큽니다).

## 태스크 1: 주요 개체 확인

1. `dvdrental` → **Schemas → public**을 펼쳐 아래 네 가지 개체 그룹을 확인하고, 괄호 안에 표시되는 개수를 표의 빈칸에 적습니다.

| 개체 | 뜻 | 개수 |
|---|---|---|
| Tables | 실제 데이터를 저장하는 테이블 | 15 |
| Views | SQL 결과를 이름 붙여 저장한 가상 테이블 | 7 |
| Functions | 저장 함수(데이터 처리 로직) | (직접 기록) |
| Sequences | 자동 증가 번호 생성기 | (직접 기록) |

2. **Tables**를 펼쳐 15개 테이블 이름을 확인하고, 각 테이블의 역할을 아래 표와 대조합니다.

| 테이블 | 저장하는 데이터 |
|---|---|
| `actor` | 배우의 이름과 성 |
| `film` | 영화 제목, 출시 연도, 길이, 등급, 대여료 |
| `film_actor` | 영화와 배우의 관계 |
| `category` | 영화 장르 |
| `film_category` | 영화와 장르의 관계 |
| `language` | 영화 언어 |
| `store` | 매장(매니저 직원, 주소) |
| `inventory` | 매장별 DVD 재고 |
| `rental` | 대여 기록(대여일, 반납일) |
| `payment` | 고객 결제 기록 |
| `staff` | 직원 |
| `customer` | 고객 |
| `address` | 고객·직원·매장 주소 |
| `city` | 도시 |
| `country` | 국가 |

✅ **태스크 완료**: dvdrental의 개체 구성을 확인했습니다.

## 태스크 2: ERD로 테이블 관계 보기

### 2.1 데이터베이스 전체 ERD

3. `dvdrental`을 마우스 오른쪽 버튼으로 클릭하고 **ERD For Database**를 선택합니다.
4. 열린 ERD 탭에서 테이블 상자의 **테이블명, 키 컬럼(🔑), 컬럼명, 자료형**과 테이블을 잇는 선을 확인합니다.

### 2.2 업무 영역별로 나누어 보기

테이블이 많으면 전체 ERD가 오히려 복잡합니다. 비슷한 업무끼리 묶어서 보면 이해가 쉽습니다.

5. 상단 메뉴 **Tools → ERD Tool**을 엽니다.
6. 왼쪽 Object Explorer에서 `customer`, `address`, `city`, `country`를 ERD 캔버스로 끌어다 놓습니다(고객 그룹).
7. 새 ERD Tool 탭을 열어 `rental`, `payment`, `inventory`, `film`, `customer`를 끌어다 놓습니다(거래 그룹).

> [!NOTE] 확인 기준
>
> 고객 그룹에서 `customer.address_id → address.address_id → city.city_id → country.country_id`로 이어지는 선이 보이고, 거래 그룹에서 `rental`이 `inventory`와 `customer`를 모두 참조하는 것이 보이면 됩니다.

✅ **태스크 완료**: ERD로 테이블 간 관계를 확인했습니다.

## 태스크 3: SQL로 테이블 구조 탐색

8. `dvdrental`을 선택하고 **Tools → Query Tool**을 엽니다.
9. 테이블 하나의 컬럼 정보를 조회합니다.

```sql
SELECT table_name, column_name, data_type, is_nullable,
       character_maximum_length
FROM information_schema.columns
WHERE table_schema = 'public'   -- 스키마 이름
  AND table_name = 'customer'   -- 테이블 이름
ORDER BY ordinal_position;
```

> [!OUTPUT]
> ```
> table_name | column_name  | data_type                   | is_nullable | character_maximum_length
> customer   | customer_id  | integer                     | NO          |
> customer   | store_id     | smallint                    | NO          |
> customer   | first_name   | character varying           | NO          | 45
> customer   | last_name    | character varying           | NO          | 45
> customer   | email        | character varying           | YES         | 50
> ...
> (10 rows)
> ```

10. `table_name`을 `film`, `rental`, `payment`로 바꿔 가며 다시 실행합니다.
11. 결과 그리드 위 **Save results to file**(💾) 버튼으로 CSV를 내려받아 엑셀이나 한글로 표를 정리할 수 있습니다. 이렇게 만든 표가 **테이블 명세서**의 출발점이 됩니다.

✅ **태스크 완료**: 컬럼 이름·자료형·NULL 허용 여부를 SQL로 조회했습니다.

## 태스크 4: 실제 데이터 확인

### 4.1 테이블별 행 수

12. 모든 테이블의 행 수를 한 번에 확인합니다.

```sql
SELECT relname AS table_name, n_live_tup AS row_count
FROM pg_stat_user_tables
ORDER BY n_live_tup DESC;
```

> [!OUTPUT]
> ```
> table_name    | row_count
> rental        | 16044
> payment       | 14596
> film_actor    |  5462
> inventory     |  4581
> film          |  1000
> film_category |  1000
> address       |   603
> city          |   600
> customer      |   599
> actor         |   200
> country       |   109
> category      |    16
> language      |     6
> staff         |     2
> store         |     2
> ```

> [!NOTE] 통계값과 정확한 값
>
> `n_live_tup`은 PostgreSQL이 관리하는 **통계 추정치**라서 복원 직후에는 0으로 보일 수 있습니다. 그럴 때는 `ANALYZE;`를 한 번 실행한 뒤 다시 조회하거나, 정확한 값이 필요하면 `SELECT count(*) FROM rental;`처럼 직접 셉니다.

### 4.2 샘플 데이터

13. 큰 테이블은 전체를 조회하지 말고 몇 건만 봅니다.

```sql
SELECT * FROM rental  LIMIT 5;
SELECT * FROM payment LIMIT 5;
SELECT film_id, title, release_year, rental_rate, length, rating
FROM film LIMIT 5;
```

> [!IMPORTANT]
> `SELECT * FROM 큰테이블;`처럼 조건 없이 전체를 읽으면 DB와 네트워크에 불필요한 부하를 줍니다. 탐색 단계에서는 항상 `LIMIT`을 붙이는 습관을 들입니다.

✅ **태스크 완료**: 테이블별 데이터 규모와 실제 값을 확인했습니다.

## 태스크 5: 뷰 정의 살펴보기

14. **Schemas → public → Views**를 펼쳐 7개 뷰를 확인합니다.

| 뷰 | 제공 정보 |
|---|---|
| `actor_info` | 배우별 출연 영화를 카테고리별로 묶은 목록 |
| `customer_list` | 고객 ID, 이름, 주소, 전화, 도시, 국가 |
| `film_list` | 영화 ID, 제목, 설명, 카테고리, 가격, 길이, 등급, 출연 배우 |
| `nicer_but_slower_film_list` | `film_list`와 같지만 배우 이름 표기를 다듬은 버전 |
| `sales_by_film_category` | 카테고리별 총매출 |
| `sales_by_store` | 매장별 총매출 |
| `staff_list` | 직원 ID, 이름, 주소, 매장 |

15. `sales_by_store`를 마우스 오른쪽 버튼으로 클릭하고 **Scripts → CREATE Script**를 선택해 뷰를 만든 SQL을 확인합니다.
16. 뷰를 조회합니다.

```sql
SELECT * FROM sales_by_store;
SELECT * FROM sales_by_film_category ORDER BY total_sales DESC LIMIT 5;
```

> [!NOTE] 확인 기준
>
> `sales_by_store`의 CREATE Script에서 `payment`, `rental`, `inventory`, `store`, `address`, `city`, `country`, `staff`를 JOIN하는 것을 확인하고, 조회 결과에 매장 2곳의 매출이 나오면 됩니다. 이런 JOIN은 5-1 차시에서 직접 작성합니다.

✅ **태스크 완료**: 뷰가 어떤 테이블로 만들어졌는지 확인했습니다.

> [!TROUBLESHOOTING]
>
> | 증상 | 원인 | 확인·해결 |
> |---|---|---|
> | `relation "customer" does not exist` | Query Tool을 `postgres` DB에서 엶 | Query Tool 탭 제목이 `dvdrental/postgres@postgresqlLab`인지 확인하고, 아니면 `dvdrental`을 선택한 뒤 다시 열기 |
> | ERD For Database 메뉴가 없음 | pgAdmin 버전이 오래됨 | pgAdmin 4 최신 버전으로 업데이트 |
> | `n_live_tup`이 모두 0 | 복원 직후 통계 미수집 | `ANALYZE;` 실행 후 다시 조회 |

## 리소스 정리

> [!WARNING]
> 실습이 끝나면 **반드시** 인스턴스를 중지합니다. 인스턴스는 다음 주차에도 사용하므로 삭제하지 않습니다.

### 태스크 1: 인스턴스 중지

1. **RDS 콘솔 → 데이터베이스**에서 `cd-pg-1234`를 선택하고 [[작업]] → **일시적으로 중지**를 클릭합니다.

✅ **리소스 정리 완료**: 인스턴스를 중지했습니다.

## 💡 핵심 포인트 정리

🗺️
**업무 영역별로 묶어서 보기**
영화·재고·고객·거래로 나누면 15개 테이블의 관계가 쉽게 보입니다.

🔎
**INFORMATION_SCHEMA로 구조 조회**
컬럼명·자료형·NULL 여부를 SQL로 뽑아 테이블 명세서를 만듭니다.

⏱️
**탐색할 때는 LIMIT**
큰 테이블은 몇 건만 읽어 DB 부하를 줄입니다.
