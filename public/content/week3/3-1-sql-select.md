---
title: 'SQL 기본: SELECT'
week: 3
session: 1
awsServices:
  - Amazon RDS for PostgreSQL
learningObjectives:
  - SELECT 문의 논리적 실행 순서를 설명할 수 있습니다.
  - WHERE, ORDER BY, LIMIT으로 원하는 데이터를 조회할 수 있습니다.
  - 별칭(AS)과 DISTINCT를 활용할 수 있습니다.
---

> [!TIP]
> 이 실습에서는 SQL의 가장 기본 연산인 **SELECT**로 dvdrental 데이터를 조회합니다. 열 선택, 별칭, 정렬, 개수 제한, 중복 제거, 조건 검색(WHERE·LIKE·IN·BETWEEN)을 차례로 익히고, 마지막으로 SELECT 문이 **어떤 순서로 실행되는지** 정리합니다.

> [!DOWNLOAD]
> 사전 준비: 2-2에서 만든 RDS 인스턴스 `cd-pg-1234`와 `dvdrental` 데이터베이스. 사전 구축되는 리소스는 없습니다.

> [!CONCEPT] SELECT 문의 구조
>
> ```sql
> SELECT 열1, 열2        -- 무엇을 보여 줄지
> FROM 테이블            -- 어디에서 가져올지
> WHERE 조건             -- 어떤 행만 남길지
> ORDER BY 열 [ASC|DESC] -- 어떤 순서로
> LIMIT n;               -- 몇 건만
> ```
>
> - SQL 키워드는 대소문자를 구분하지 않지만, **문자열 값('Smith')은 구분**합니다
> - 한 줄에 몰아 쓰기보다 절마다 줄을 바꾸면 읽기 쉽습니다
> - 주석은 한 줄이면 `--`, 여러 줄이면 `/* ... */`를 씁니다

> [!ARCHITECTURE] 실습 아키텍처 다이어그램 - SQL 실습 환경
>
> ```
> [내 PC: pgAdmin 4 Query Tool] --TCP 5432--> [RDS PostgreSQL cd-pg-1234] --> dvdrental (15 tables)
> ```

## 실습 시작 전 · 계정과 콘솔 준비

교안 `03-1_SQL기본_SELECT`를 보면서 진행합니다.

1. [AWS Management Console](https://console.aws.amazon.com/)에 로그인하고 리전이 **아시아 태평양(서울) ap-northeast-2**인지 확인합니다.
2. **RDS → 데이터베이스**에서 2-2에서 만든 `cd-pg-1234`의 상태를 확인합니다. **중지됨**이면 [[작업]] → **시작**을 클릭하고 **사용 가능**이 될 때까지 3~5분 기다립니다.
3. pgAdmin 4를 실행하고 `postgresqlLab` → **Databases → dvdrental**을 선택한 뒤 **Tools → Query Tool**을 엽니다.
4. Query Tool 탭 제목이 `dvdrental/postgres@postgresqlLab`인지 확인합니다. 접속이 안 되면 IP가 바뀐 경우가 많으므로 2-2 태스크 2의 28번 단계로 보안 그룹에 **내 IP**를 다시 추가합니다.

> [!NOTE] SQL 실행 방법
>
> Query Tool에서 여러 SQL을 적어 두고 실행할 문장만 드래그해 선택한 뒤 [[F5]]를 누르면 선택한 부분만 실행됩니다. 결과는 아래 **Data Output** 탭에 나옵니다.

## 태스크 1: 기본 조회

### 1.1 전체 조회와 건수

1. 테이블 전체를 조회합니다. 가장 쉬운 쿼리지만 실무에서는 큰 테이블에 쓰지 않는 것이 좋습니다.

```sql
-- 고객 전체 조회
SELECT * FROM customer;
/* 영화 전체 조회 */
SELECT * FROM film;
```

2. `COUNT(*)`로 행 수를 셉니다. `COUNT(컬럼)`은 그 컬럼이 NULL이 아닌 행만 셉니다.

```sql
SELECT COUNT(*) FROM customer;
SELECT COUNT(*) FROM address;
SELECT COUNT(address2) FROM address;
```

> [!OUTPUT]
> ```
> count       count       count
> 599         603         599
> ```

> [!NOTE] 확인 기준
>
> `address`는 603행인데 `COUNT(address2)`는 그보다 작게 나와야 합니다. `address2`에 NULL인 행이 있기 때문입니다. NULL은 3-3 차시에서 자세히 다룹니다.

### 1.2 원하는 열만, 별칭 붙여 조회

3. 필요한 열만 나열합니다. 열 순서는 자유입니다.

```sql
SELECT first_name, last_name FROM customer;
SELECT title, release_year FROM film;
```

4. `AS`로 결과 열 이름을 바꿉니다(별칭, Alias). `AS`는 생략할 수 있고, 공백이나 대문자를 살리려면 큰따옴표로 감쌉니다.

```sql
SELECT first_name AS 이름, last_name AS 성 FROM customer;
SELECT title "영화 제목", rental_rate 대여료 FROM film;
SELECT first_name || ' ' || last_name AS full_name FROM customer;
SELECT c.first_name FROM customer AS c;   -- 테이블 별칭
```

✅ **태스크 완료**: 전체·일부 열 조회와 별칭을 익혔습니다.

## 태스크 2: 정렬, 개수 제한, 중복 제거

### 2.1 ORDER BY

5. 정렬 기본값은 오름차순(`ASC`)이고 내림차순은 `DESC`를 붙입니다. 여러 열로 정렬하면 앞 열이 같을 때 다음 열로 정렬합니다.

```sql
SELECT * FROM customer ORDER BY first_name ASC;
SELECT * FROM film ORDER BY length DESC;
SELECT * FROM payment ORDER BY staff_id, customer_id, amount DESC;
```

### 2.2 LIMIT과 OFFSET

6. `LIMIT n`은 앞에서 n건, `OFFSET m`은 m건을 건너뜁니다. 아래는 고객 6번째부터 10번째까지 5건입니다.

```sql
SELECT * FROM customer ORDER BY customer_id LIMIT 5;
SELECT * FROM customer ORDER BY customer_id OFFSET 5 LIMIT 5;
```

> [!OUTPUT]
> ```
> customer_id | first_name | ...
> 6           | Jennifer   |
> 7           | Maria      |
> 8           | Susan      |
> 9           | Margaret   |
> 10          | Dorothy    |
> ```

> [!IMPORTANT]
> `ORDER BY` 없이 `LIMIT`만 쓰면 어떤 행이 나올지 보장되지 않습니다. 게시판 페이지처럼 순서가 중요한 조회에는 항상 `ORDER BY`를 함께 씁니다.

### 2.3 DISTINCT

7. 열의 고유한 값만 봅니다. 고유 값의 개수는 `COUNT(DISTINCT 열)`로 셉니다.

```sql
SELECT DISTINCT rating FROM film;
SELECT DISTINCT district FROM address;
SELECT COUNT(DISTINCT district) FROM address;
```

> [!OUTPUT]
> ```
> rating
> PG-13
> NC-17
> R
> PG
> G
> (5 rows)
> ```

✅ **태스크 완료**: 정렬, 페이지 단위 조회, 중복 제거를 익혔습니다.

## 태스크 3: WHERE로 조건 검색

### 3.1 비교 연산자

8. `=`, `>`, `<`, `>=`, `<=`, 같지 않음은 `<>` 또는 `!=`를 씁니다.

```sql
SELECT * FROM customer WHERE last_name = 'Smith';
SELECT * FROM customer WHERE customer_id > 590;
SELECT * FROM film     WHERE rental_duration = 5;
SELECT * FROM customer WHERE active = 1;
SELECT * FROM payment  WHERE amount > 5.00;
SELECT * FROM rental   WHERE return_date IS NULL;   -- 아직 반납 안 된 대여
```

> [!NOTE] 확인 기준
>
> `last_name = 'Smith'`는 1건(Mary Smith)이 나오고, `last_name = 'smith'`처럼 소문자로 쓰면 0건이 나와야 합니다. 문자열 값은 대소문자를 구분합니다.

### 3.2 범위: BETWEEN

9. `BETWEEN a AND b`는 **양쪽 경계값을 포함**합니다. 두 쿼리의 결과 건수를 비교합니다.

```sql
SELECT * FROM rental WHERE rental_id >= 10 AND rental_id < 20;   -- 10~19
SELECT * FROM rental WHERE rental_id BETWEEN 10 AND 20;          -- 10~20
```

### 3.3 문자열 패턴: LIKE

10. `%`는 0개 이상의 아무 문자, `_`는 정확히 한 문자입니다. 대소문자를 무시하려면 PostgreSQL의 `ILIKE`를 씁니다.

```sql
SELECT * FROM customer WHERE first_name LIKE 'A%';    -- A로 시작
SELECT * FROM film     WHERE title ILIKE '%dog%';     -- dog 포함(대소문자 무시)
SELECT * FROM staff    WHERE email LIKE '%.com';      -- .com으로 끝
SELECT * FROM customer WHERE last_name LIKE '__n%';   -- 세 번째 글자가 n
```

> [!CONCEPT] 어떤 LIKE가 가장 빠를까?
>
> `LIKE 'A%'`, `LIKE '%A%'`, `LIKE '%A'` 중 성능이 가장 좋은 것은 **`LIKE 'A%'`**입니다. 앞부분이 고정되어 있으면 인덱스로 범위를 좁힐 수 있지만, `%`로 시작하면 모든 행을 처음부터 끝까지 확인해야 합니다. 인덱스는 10-2 차시에서 다룹니다.

### 3.4 여러 조건: AND, OR, IN

11. `AND`가 `OR`보다 먼저 계산됩니다. 두 쿼리의 결과가 왜 다른지 확인합니다.

```sql
-- (R) 또는 (PG-13이면서 대여 기간 4일 이상)
SELECT title, rating, rental_duration FROM film
WHERE rating = 'R' OR rating = 'PG-13' AND rental_duration >= 4;

-- (R 또는 PG-13)이면서 대여 기간 4일 이상
SELECT title, rating, rental_duration FROM film
WHERE (rating = 'R' OR rating = 'PG-13') AND rental_duration >= 4;
```

12. 비교할 값이 여러 개면 `OR`를 늘어놓는 대신 `IN`을 씁니다.

```sql
SELECT * FROM category WHERE name IN ('Comedy', 'Action', 'Drama');
```

> [!NOTE] 확인 기준
>
> 11번의 첫 쿼리 결과에는 `rental_duration`이 3인 R 등급 영화가 섞여 있고, 괄호를 친 두 번째 쿼리에는 없어야 합니다.

✅ **태스크 완료**: 비교·범위·패턴·복합 조건으로 행을 걸러 냈습니다.

## 태스크 4: 문자열 함수와 실행 순서

### 4.1 기본 문자열 함수

13. 자주 쓰는 문자열 함수를 실행해 봅니다. 3-2 차시에서 더 많은 함수를 다룹니다.

```sql
SELECT UPPER(first_name) FROM customer LIMIT 3;
SELECT title, LENGTH(title) FROM film LIMIT 3;
SELECT LEFT(title, 5) FROM film LIMIT 3;
SELECT CONCAT(first_name, ' ', last_name) FROM staff;
```

### 4.2 SELECT 문의 논리적 실행 순서

SQL은 **쓰는 순서와 실행되는 순서가 다릅니다.**

| 실행 순서 | 절 | 하는 일 |
|---|---|---|
| 1 | `FROM` | 대상 테이블을 정함 |
| 2 | `JOIN ... ON` | 다른 테이블을 연결 |
| 3 | `WHERE` | 행을 걸러 냄 |
| 4 | `GROUP BY` | 그룹으로 묶음 |
| 5 | `HAVING` | 그룹을 걸러 냄 |
| 6 | `SELECT` | 보여 줄 열을 계산(별칭이 이때 생김) |
| 7 | `ORDER BY` | 정렬 |
| 8 | `LIMIT` | 개수 제한 |

14. 실행 순서 때문에 생기는 차이를 확인합니다.

```sql
-- 오류: WHERE는 SELECT보다 먼저 실행되어 별칭 full_name을 모름
SELECT first_name || ' ' || last_name AS full_name
FROM customer
WHERE full_name LIKE 'A%';

-- 정상: ORDER BY는 SELECT 다음이라 별칭을 쓸 수 있음
SELECT first_name || ' ' || last_name AS full_name
FROM customer
ORDER BY full_name
LIMIT 5;
```

> [!OUTPUT]
> ```
> ERROR:  column "full_name" does not exist
> LINE 3: WHERE full_name LIKE 'A%';
> ```

✅ **태스크 완료**: 문자열 함수를 써 보고 SELECT 실행 순서를 오류로 확인했습니다.

> [!TROUBLESHOOTING]
>
> | 증상 | 원인 | 확인·해결 |
> |---|---|---|
> | `column "smith" does not exist` | 문자열을 큰따옴표로 감쌈 | 문자열 값은 작은따옴표 `'Smith'`, 큰따옴표는 열·테이블 이름에만 사용 |
> | 결과가 0건인데 데이터는 있을 것 같음 | 대소문자 불일치 | `ILIKE`를 쓰거나 `LOWER(열) = 'smith'`로 비교 |
> | 교안의 SQL을 복사했더니 `syntax error at or near "’"` | 둥근 따옴표(’ ‘)가 섞임 | 작은따옴표를 키보드의 `'`로 다시 입력 |
> | `ORDER BYfirst_name` 오류 | 복사하면서 공백이 빠짐 | 키워드와 열 이름 사이에 공백 추가 |

### 제출

| 항목 | 내용 |
|---|---|
| SQL 1 | 대여료(`rental_rate`)가 4달러 이상이고 길이(`length`)가 150분 이상인 영화를 길이 내림차순으로 10건 |
| SQL 2 | 이메일이 `.org`로 끝나지 않는 활성 고객(`active = 1`) 수 |
| SQL 3 | `film`의 등급(`rating`)별 고유 값과 그 개수 |
| 서술 | 태스크 4.2의 오류가 왜 났는지 실행 순서로 설명 |

## 리소스 정리

> [!WARNING]
> 실습이 끝나면 **반드시** RDS 인스턴스를 중지합니다. 다음 주차에도 사용하므로 삭제하지 않습니다.

### 태스크 1: 인스턴스 중지

1. **RDS 콘솔 → 데이터베이스**에서 `cd-pg-1234`를 선택하고 [[작업]] → **일시적으로 중지**를 클릭합니다.
2. 상태가 **중지 중 → 중지됨**으로 바뀌는지 확인합니다.

✅ **리소스 정리 완료**: 인스턴스를 중지했습니다.

## 💡 핵심 포인트 정리

📋
**SELECT의 기본 다섯 절**
SELECT·FROM·WHERE·ORDER BY·LIMIT로 대부분의 조회를 만듭니다.

🔍
**조건은 AND가 OR보다 먼저**
의도한 묶음이 있으면 괄호로 분명히 표시합니다.

🔢
**쓰는 순서 ≠ 실행 순서**
FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT 순서로 실행됩니다.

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
| 태스크 1 | 셀 2: `q("SELECT COUNT(*) FROM customer")` 등 | 코랩 → RDS |
| 태스크 2 | 셀 3: 정렬·LIMIT·DISTINCT 쿼리 | 코랩 → RDS |
| 태스크 3 | 셀 4: WHERE 조건 쿼리 | 코랩 → RDS |
| 태스크 4 | 셀 5: 문자열 함수, 별칭 오류 확인(오류는 `try/except`로 출력) | 코랩 → RDS |

> [!WARNING] 권한과 비용
>
> DB 암호는 코드에 쓰지 말고 **보안 비밀**에서 불러옵니다. 5432 포트를 `0.0.0.0/0`으로 열어 둔 채 두면 누구나 접속을 시도할 수 있으므로, 실습이 끝나면 인바운드 규칙을 **내 IP**로 되돌리고 인스턴스를 중지합니다.
