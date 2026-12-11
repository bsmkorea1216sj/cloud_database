---
title: '데이터 자료형과 변환'
week: 4
session: 1
awsServices:
  - Amazon RDS for PostgreSQL
learningObjectives:
  - PostgreSQL의 주요 자료형을 설명할 수 있습니다.
  - pg_column_size()로 자료형별 크기를 확인할 수 있습니다.
  - CAST와 ::로 자료형을 변환할 수 있습니다.
---

> [!TIP]
> 열마다 알맞은 **자료형(Data Type)**을 고르면 저장 공간이 줄고, 잘못된 값이 들어오는 것도 막을 수 있습니다. 이 실습에서는 PostgreSQL의 숫자·문자·날짜·논리·JSON·배열 자료형을 직접 만들어 `pg_column_size()`로 크기를 재 보고, 자료형 사이를 변환하는 방법을 익힙니다.

> [!DOWNLOAD]
> 사전 준비: RDS 인스턴스 `cd-pg-1234`와 `dvdrental`. 실습 중 `test_` 로 시작하는 연습 테이블을 만들고 마지막에 지웁니다.

> [!CONCEPT] PostgreSQL 주요 자료형
>
> | 분류 | 자료형 | 크기 | 범위·특징 |
> |---|---|---|---|
> | 정수 | `SMALLINT` | 2바이트 | -32,768 ~ 32,767 |
> | | `INTEGER` | 4바이트 | 약 ±21억 |
> | | `BIGINT` | 8바이트 | 약 ±922경 |
> | | `SERIAL`·`BIGSERIAL` | 4·8바이트 | 자동 증가 정수(시퀀스 사용) |
> | 실수 | `REAL`(FLOAT4) | 4바이트 | 유효 숫자 약 6자리 |
> | | `DOUBLE PRECISION`(FLOAT8) | 8바이트 | 유효 숫자 약 15자리 |
> | | `NUMERIC(p,s)` | 가변 | 정확한 십진수. 금액에 사용(`payment.amount`는 `numeric(5,2)`) |
> | 문자 | `CHAR(n)` | n자 고정 | 짧으면 공백으로 채움 |
> | | `VARCHAR(n)` | 가변 | 최대 n자 |
> | | `TEXT` | 가변 | 길이 제한 없음(최대 약 1GB) |
> | 날짜·시간 | `DATE` | 4바이트 | 날짜 |
> | | `TIME` | 8바이트 | 시각 |
> | | `TIMESTAMP`·`TIMESTAMPTZ` | 8바이트 | 날짜와 시각(TZ는 시간대 포함) |
> | 논리 | `BOOLEAN` | 1바이트 | true, false, NULL |
> | 반정형 | `JSON`·`JSONB` | 가변 | JSONB는 이진 형식으로 저장해 검색·인덱스에 유리 |
> | 배열 | `INTEGER[]`, `TEXT[]` 등 | 가변 | 한 열에 같은 타입 값 여러 개 |

> [!ARCHITECTURE] 실습 아키텍처 다이어그램 - SQL 실습 환경
>
> ```
> [내 PC: pgAdmin 4 Query Tool] --TCP 5432--> [RDS PostgreSQL cd-pg-1234] --> dvdrental
> ```

## 실습 시작 전 · 계정과 콘솔 준비

교안 `04-1_데이터 자료형 및 변환`를 보면서 진행합니다.

1. [AWS Management Console](https://console.aws.amazon.com/)에 로그인하고 리전이 **아시아 태평양(서울) ap-northeast-2**인지 확인합니다.
2. **RDS → 데이터베이스**에서 2-2에서 만든 `cd-pg-1234`의 상태를 확인합니다. **중지됨**이면 [[작업]] → **시작**을 클릭하고 **사용 가능**이 될 때까지 3~5분 기다립니다.
3. pgAdmin 4를 실행하고 `postgresqlLab` → **Databases → dvdrental**을 선택한 뒤 **Tools → Query Tool**을 엽니다.
4. Query Tool 탭 제목이 `dvdrental/postgres@postgresqlLab`인지 확인합니다. 접속이 안 되면 IP가 바뀐 경우가 많으므로 2-2 태스크 2의 28번 단계로 보안 그룹에 **내 IP**를 다시 추가합니다.

> [!NOTE] SQL 실행 방법
>
> Query Tool에서 여러 SQL을 적어 두고 실행할 문장만 드래그해 선택한 뒤 [[F5]]를 누르면 선택한 부분만 실행됩니다. 결과는 아래 **Data Output** 탭에 나옵니다.

## 태스크 1: 자료형별 크기 재기

### 1.1 숫자형

1. 연습 테이블을 만들고 값을 넣은 뒤 `pg_column_size()`로 저장 크기를 확인합니다.

```sql
CREATE TABLE test_int (id SERIAL, num SMALLINT);
INSERT INTO test_int (num) VALUES (100);
SELECT id, num, pg_column_size(id) AS id_size, pg_column_size(num) AS num_size FROM test_int;

CREATE TABLE test_float (value REAL, value8 DOUBLE PRECISION);
INSERT INTO test_float VALUES (100.0, 100.0);
SELECT pg_column_size(value) AS real_size, pg_column_size(value8) AS double_size FROM test_float;

SELECT pg_column_size(42::INTEGER) AS int4, pg_column_size(42::BIGINT) AS int8;
```

> [!OUTPUT]
> ```
> id | num | id_size | num_size       real_size | double_size       int4 | int8
> 1  | 100 | 4       | 2              4         | 8                 4    | 8
> ```

### 1.2 문자형

2. 같은 `TEXT` 열이라도 저장한 문자열 길이에 따라 크기가 달라집니다. 한글은 UTF-8에서 한 글자에 3바이트입니다.

```sql
CREATE TABLE test_text (info TEXT);
INSERT INTO test_text VALUES ('아름다운 우리강산'), ('아름다운 우리강산 푸르게 푸르게');
SELECT info, length(info) AS chars, pg_column_size(info) AS bytes FROM test_text;
```

### 1.3 날짜, JSON, 배열

3. 날짜·JSONB·배열 열을 만들어 크기를 확인합니다.

```sql
CREATE TABLE test_time (created_at TIMESTAMP);
INSERT INTO test_time VALUES (now());
SELECT created_at, pg_column_size(created_at) FROM test_time;

CREATE TABLE test_json (data JSONB);
INSERT INTO test_json VALUES
('{"id": 101, "name": "Alice Kim", "email": "alice.kim@example.com",
  "is_active": true, "roles": ["admin", "editor"]}');
SELECT data, data->>'name' AS name, data->'roles'->>0 AS first_role,
       pg_column_size(data) AS bytes
FROM test_json;

CREATE TABLE test_array (values_ INTEGER[]);
INSERT INTO test_array VALUES (ARRAY[10, 20, 30, 40]);
SELECT values_, values_[2] AS second, pg_column_size(values_) AS bytes FROM test_array;
```

> [!NOTE] 확인 기준
>
> `TIMESTAMP`는 8바이트, JSON에서 `name`은 `Alice Kim`, `first_role`은 `admin`, 배열의 두 번째 값은 `20`이 나와야 합니다. PostgreSQL 배열은 **1부터** 번호를 매깁니다.

### 1.4 dvdrental 열의 실제 크기

4. 기존 테이블의 열 크기도 같은 방법으로 봅니다.

```sql
SELECT pg_column_size(amount)       AS amount_numeric,
       pg_column_size(payment_date) AS payment_ts,
       pg_column_size(customer_id)  AS customer_smallint
FROM payment LIMIT 1;
```

✅ **태스크 완료**: 자료형마다 저장 크기가 어떻게 다른지 확인했습니다.

## 태스크 2: CHAR와 VARCHAR

5. 같은 문자열을 `CHAR(10)`과 `VARCHAR(10)`에 넣고 비교합니다.

```sql
CREATE TABLE test_char (c CHAR(10), v VARCHAR(10));
INSERT INTO test_char VALUES ('Hello', 'Hello');
SELECT '[' || c::text || ']' AS c_val, octet_length(c) AS c_len,
       '[' || v || ']'       AS v_val, octet_length(v) AS v_len,
       pg_column_size(c) AS c_size, pg_column_size(v) AS v_size
FROM test_char;
```

| 구분 | CHAR(n) | VARCHAR(n) |
|---|---|---|
| 길이 | 고정. 짧으면 뒤를 공백으로 채움 | 입력한 만큼 + 길이 정보 |
| 어울리는 데이터 | 국가 코드 `'KR'`, 성별 코드처럼 길이가 항상 같은 값 | 이름, 주소, 이메일 |

> [!IMPORTANT] PostgreSQL에서의 성능
>
> 일반적으로 "CHAR는 고정 길이라 비교·정렬이 빠르다"고 설명하지만, **PostgreSQL에서는 세 문자형의 성능 차이가 거의 없고 오히려 `CHAR(n)`이 공백 처리 때문에 약간 느릴 수 있습니다**(PostgreSQL 공식 문서 Character Types). PostgreSQL에서는 보통 `TEXT`나 `VARCHAR(n)`을 쓰고, 길이가 꼭 고정이어야 하는 코드값만 `CHAR(n)`을 씁니다. 다른 DBMS(Oracle, SQL Server)에서는 사정이 다를 수 있습니다.

✅ **태스크 완료**: 고정 길이와 가변 길이 문자형의 차이를 확인했습니다.

## 태스크 3: 자료형 변환

### 3.1 문자 ↔ 숫자

6. 숫자로만 된 우편번호만 골라 정수로 바꿉니다. `~ '^\d+$'`는 "처음부터 끝까지 숫자만"이라는 정규식입니다.

```sql
SELECT postal_code, postal_code::INTEGER AS postal_code_int
FROM address
WHERE postal_code ~ '^\d+$'
LIMIT 5;

SELECT customer_id,
       customer_id::TEXT                AS id_text,
       TO_CHAR(customer_id, 'FM00000')  AS id_padded    -- 앞을 0으로 채움
FROM customer LIMIT 3;
```

> [!OUTPUT]
> ```
> customer_id | id_text | id_padded
> 1           | 1       | 00001
> 2           | 2       | 00002
> 3           | 3       | 00003
> ```

### 3.2 정수 ↔ 실수

7. 정수끼리 나누면 소수점이 버려집니다. 한쪽을 실수로 바꾸면 소수까지 계산됩니다.

```sql
SELECT 10 / 3        AS int_div,
       10 / 3.0      AS numeric_div,
       10::FLOAT / 3 AS float_div,
       ROUND(10::NUMERIC / 3, 2) AS rounded,
       CAST(10 AS NUMERIC(3,1))  AS num_3_1;
```

> [!OUTPUT]
> ```
> int_div | numeric_div        | float_div          | rounded | num_3_1
> 3       | 3.3333333333333333 | 3.3333333333333335 | 3.33    | 10.0
> ```

### 3.3 문자 ↔ 날짜

8. 문자열을 날짜로, 날짜를 원하는 서식의 문자열로 바꿉니다.

```sql
SELECT '2026-09-01'::DATE                          AS d1,
       TO_DATE('09-01-2026', 'MM-DD-YYYY')         AS d2,
       TO_DATE('06 Nov 2024', 'DD Mon YYYY')       AS d3,
       TO_NUMBER('0127', '9999')                   AS n1,
       to_timestamp(1767225600)                    AS from_unix;   -- 유닉스 시간(초)

SELECT rental_date,
       rental_date::TEXT                             AS as_text,
       TO_CHAR(rental_date, 'YYYY-MM-DD HH24:MI')    AS fmt1,
       TO_CHAR(rental_date, 'YYYY"년" MM"월" DD"일" Dy') AS fmt2
FROM rental LIMIT 3;
```

| 패턴 | 뜻 | 패턴 | 뜻 |
|---|---|---|---|
| `YYYY` | 4자리 연도 | `HH`, `HH24` | 12시간제, 24시간제 시 |
| `MM` | 2자리 월 | `MI` | 분 |
| `Mon`, `Month` | 영문 월 약어, 전체 | `SS` | 초 |
| `DD` | 2자리 일 | `9` | 숫자 자릿수 |
| `Dy`, `Day` | 영문 요일 약어, 전체 | `D` | 소수점 위치 |
| `FM` | 앞뒤 공백·0 제거 | `0` | 빈 자리를 0으로 채움 |

> [!NOTE] 확인 기준
>
> `d1`, `d2`가 모두 `2026-09-01`, `d3`이 `2024-11-06`, `n1`이 `127`이면 됩니다.

✅ **태스크 완료**: 문자·숫자·날짜 사이를 변환했습니다.

> [!TROUBLESHOOTING]
>
> | 증상 | 원인 | 확인·해결 |
> |---|---|---|
> | `invalid input syntax for type integer` | 숫자가 아닌 문자가 섞인 값 변환 | `WHERE 열 ~ '^\d+$'`로 걸러 낸 뒤 변환 |
> | `value too long for type character varying(10)` | 정의한 길이보다 긴 값 | 길이를 늘리거나 `TEXT` 사용 |
> | `smallint out of range` | SMALLINT 범위(32,767) 초과 | `INTEGER`나 `BIGINT`로 변경 |
> | JSON 입력에서 `invalid input syntax for type json` | 문자열 값에 큰따옴표 누락, 둥근 따옴표 | 모든 키와 문자열 값을 `"`로 감싸고 작은따옴표는 키보드 `'` 사용 |

### 제출

| 항목 | 내용 |
|---|---|
| SQL 1 | `film`의 `rental_rate`, `length`, `rating`, `special_features`의 자료형을 `information_schema.columns`로 조회 |
| SQL 2 | `payment_date`를 `2007년 02월 15일 (Thu)` 형식으로 출력 |
| SQL 3 | `test_json`에서 `roles` 배열에 `editor`가 들어 있는지 `data->'roles' ? 'editor'`로 확인 |

## 리소스 정리

> [!WARNING]
> 실습이 끝나면 **반드시** RDS 인스턴스를 중지합니다. 다음 주차에도 사용하므로 삭제하지 않습니다.

### 태스크 1: 연습 테이블 삭제

1. 아래 SQL을 실행합니다.

```sql
DROP TABLE IF EXISTS test_int, test_float, test_text, test_time, test_json, test_array, test_char;
```

### 태스크 2: 인스턴스 중지

2. **RDS 콘솔 → 데이터베이스**에서 `cd-pg-1234`를 선택하고 [[작업]] → **일시적으로 중지**를 클릭합니다.
3. 상태가 **중지 중 → 중지됨**으로 바뀌는지 확인합니다.

✅ **리소스 정리 완료**: 연습 테이블을 지우고 인스턴스를 중지했습니다.

## 💡 핵심 포인트 정리

📏
**알맞은 자료형이 공간과 품질을 지킨다**
금액은 NUMERIC, 코드값은 짧은 문자형, 반정형 데이터는 JSONB를 씁니다.

🔁
**CAST와 ::은 같은 일**
변환 전에 정규식으로 값을 검사하면 변환 오류를 막을 수 있습니다.

🗓️
**날짜 서식은 TO_CHAR, 해석은 TO_DATE**
패턴 문자(YYYY, MM, DD, HH24, MI)를 기억합니다.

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
| 태스크 1 | 셀 2: `test_` 테이블 생성(커서 실행)과 크기 조회 | 코랩 → RDS |
| 태스크 2 | 셀 3: CHAR·VARCHAR 비교 | 코랩 → RDS |
| 태스크 3 | 셀 4: 형 변환 쿼리 | 코랩 → RDS |
| 정리 | 셀 5: `DROP TABLE test_...` | 코랩 → RDS |

> [!WARNING] 권한과 비용
>
> DB 암호는 코드에 쓰지 말고 **보안 비밀**에서 불러옵니다. 5432 포트를 `0.0.0.0/0`으로 열어 둔 채 두면 누구나 접속을 시도할 수 있으므로, 실습이 끝나면 인바운드 규칙을 **내 IP**로 되돌리고 인스턴스를 중지합니다.
