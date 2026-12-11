---
title: '데이터 전처리'
week: 3
session: 2
awsServices:
  - Amazon RDS for PostgreSQL
learningObjectives:
  - split_part, substring 등 문자열 함수로 값을 가공할 수 있습니다.
  - 숫자와 날짜 함수로 값을 변환할 수 있습니다.
  - COALESCE 등으로 NULL 값을 처리할 수 있습니다.
---

> [!TIP]
> 분석에 바로 쓸 수 있는 깨끗한 데이터는 드뭅니다. 이 실습에서는 PostgreSQL 함수로 **문자열을 쪼개고 찾고 바꾸는 법**, **정규 표현식**으로 웹 로그에서 도메인·경로·ID를 뽑는 법, **숫자·날짜 변환**, **NULL 처리**와 **형 변환**을 익힙니다.

> [!DOWNLOAD]
> 사전 준비: RDS 인스턴스 `cd-pg-1234`와 `dvdrental`. 태스크 3에서 연습용 테이블 `access_log`를 SQL로 직접 만듭니다.

> [!CONCEPT] 전처리 함수 지도
>
> | 대상 | 주요 함수 |
> |---|---|
> | 문자열 | `split_part`, `position`, `length`, `lower`·`upper`, `trim`·`ltrim`·`rtrim`, `replace`, `substring` |
> | 정규 표현식 | `~`(일치 검사), `substring(... FROM '패턴')`, `regexp_replace`, `regexp_matches` |
> | 숫자 | `round`, `ceil`, `floor`, `abs`, `mod` |
> | 날짜·시간 | `now()`, `current_date`, `date_part`, `age`, `to_char`, `interval` |
> | NULL | `coalesce`, `nullif` |
> | 형 변환 | `CAST(값 AS 타입)`, `값::타입` |

> [!ARCHITECTURE] 실습 아키텍처 다이어그램 - SQL 실습 환경
>
> ```
> [내 PC: pgAdmin 4 Query Tool] --TCP 5432--> [RDS PostgreSQL cd-pg-1234] --> dvdrental (+ access_log 연습 테이블)
> ```

## 실습 시작 전 · 계정과 콘솔 준비

교안 `03-2_데이터전처리1`를 보면서 진행합니다.

1. [AWS Management Console](https://console.aws.amazon.com/)에 로그인하고 리전이 **아시아 태평양(서울) ap-northeast-2**인지 확인합니다.
2. **RDS → 데이터베이스**에서 2-2에서 만든 `cd-pg-1234`의 상태를 확인합니다. **중지됨**이면 [[작업]] → **시작**을 클릭하고 **사용 가능**이 될 때까지 3~5분 기다립니다.
3. pgAdmin 4를 실행하고 `postgresqlLab` → **Databases → dvdrental**을 선택한 뒤 **Tools → Query Tool**을 엽니다.
4. Query Tool 탭 제목이 `dvdrental/postgres@postgresqlLab`인지 확인합니다. 접속이 안 되면 IP가 바뀐 경우가 많으므로 2-2 태스크 2의 28번 단계로 보안 그룹에 **내 IP**를 다시 추가합니다.

> [!NOTE] SQL 실행 방법
>
> Query Tool에서 여러 SQL을 적어 두고 실행할 문장만 드래그해 선택한 뒤 [[F5]]를 누르면 선택한 부분만 실행됩니다. 결과는 아래 **Data Output** 탭에 나옵니다.

## 태스크 1: 문자열 쪼개고 찾기

### 1.1 split_part와 position

1. `split_part(문자열, 구분자, n)`은 구분자로 나눈 n번째 조각을 돌려줍니다.

```sql
SELECT split_part('123@456@789', '@', 3);                          -- 789
SELECT email, split_part(email, '@', 1) AS username FROM customer LIMIT 3;
SELECT title, split_part(title, ' ', 1) AS first_word FROM film LIMIT 3;
```

> [!OUTPUT]
> ```
> email                                | username
> mary.smith@sakilacustomer.org        | mary.smith
> patricia.johnson@sakilacustomer.org  | patricia.johnson
> linda.williams@sakilacustomer.org    | linda.williams
> ```

2. `position(찾을문자 IN 문자열)`은 위치(1부터 시작)를, 없으면 0을 돌려줍니다.

```sql
SELECT email, position('@' IN email) AS at_pos FROM customer LIMIT 3;
```

### 1.2 길이, 대소문자, 공백

3. 길이와 대소문자를 바꿉니다.

```sql
SELECT title, length(title) AS title_length FROM film LIMIT 3;
SELECT first_name, lower(first_name), upper(last_name) FROM customer LIMIT 3;
```

4. `trim`은 양끝 공백이나 지정 문자를 지웁니다.

```sql
SELECT '  Hello  ' AS raw, trim('  Hello  ') AS trimmed;
SELECT trim(BOTH 'x' FROM 'xxxabcxxx') AS both_side,
       ltrim('xxxabcxxx', 'x')         AS left_only,
       rtrim('xxxabcxxx', 'x')         AS right_only;
```

> [!OUTPUT]
> ```
> both_side | left_only | right_only
> abc       | abcxxx    | xxxabc
> ```

### 1.3 replace

5. `replace(문자열, 찾을값, 바꿀값)`으로 치환합니다.

```sql
SELECT replace('2026-09-09', '-', ' ') AS new_date;
SELECT description, replace(description, 'A ', '') AS cleaned
FROM film LIMIT 3;
```

✅ **태스크 완료**: 문자열을 쪼개고, 찾고, 다듬고, 바꾸었습니다.

## 태스크 2: 정규 표현식

### 2.1 패턴 문법

| 패턴 | 뜻 | 예 |
|---|---|---|
| `.` | 아무 문자 1개 | `a.c` → abc, acc |
| `*` | 앞 문자 0회 이상 | `bo*` → b, booo |
| `+` | 앞 문자 1회 이상 | `bo+` → bo, boo |
| `?` | 앞 문자 0 또는 1회 | `colou?r` → color, colour |
| `[abc]` | a, b, c 중 하나 | |
| `[^0-9]` | 숫자가 아닌 문자 | |
| `{n}` | n회 반복 | `a{3}` → aaa |
| `( )` | 그룹(이 부분만 추출) | `(abc)+` |
| `^`, `$` | 문자열의 시작, 끝 | `^Hello`, `world$` |

### 2.2 substring으로 패턴 추출

6. `substring(문자열 FROM '패턴')`은 패턴에 맞는 부분(그룹이 있으면 그룹 안)을 돌려줍니다. `~`는 패턴 일치 여부를 검사합니다.

```sql
-- 이메일 도메인 추출: @ 뒤의 모든 문자
SELECT email, substring(email FROM '@(.+)$') AS domain FROM customer LIMIT 3;

-- 영화 설명에 숫자가 있는 경우만, 숫자 부분 추출
SELECT title, substring(description FROM '[0-9]+') AS number_part
FROM film WHERE description ~ '[0-9]';
```

### 2.3 regexp_replace와 regexp_matches

7. 숫자만 남기기: `[^0-9]`(숫자가 아닌 문자)를 빈 문자열로 바꿉니다. 마지막 인자 `'g'`(global)가 없으면 **첫 번째 하나만** 바뀝니다.

```sql
SELECT regexp_replace('a1b2c3', '[^0-9]', '', 'g') AS with_g,
       regexp_replace('a1b2c3', '[^0-9]', '')      AS without_g;
SELECT regexp_matches('a1b2c3', '[0-9]', 'g') AS each_number;
```

> [!OUTPUT]
> ```
> with_g | without_g
> 123    | 1b2c3
>
> each_number
> {1}
> {2}
> {3}
> ```

✅ **태스크 완료**: 정규 표현식으로 패턴을 검사하고 추출·치환했습니다.

## 태스크 3: 웹 로그에서 도메인·경로·ID 추출

8. 연습용 테이블을 만들고 데이터를 넣습니다.

```sql
DROP TABLE IF EXISTS access_log;
CREATE TABLE access_log (
    stamp    varchar(500),
    referrer text,
    url      text
);
INSERT INTO access_log VALUES
 ('2025-06-01 12:12:00', 'http://www.asomebi.com/path1/index.php?k1=v1&k2=v2#Ref1', 'http://www.asomebi.com/video/detail?id=001'),
 ('2025-06-01 12:12:01', 'http://www.asomebi.net/path1/index.php?k1=v1&k2=v2#Ref1', 'http://www.asomebi.com/video#ref'),
 ('2025-06-01 12:12:01', 'https://www.other.com/',                                  'http://www.asomebi.com/book/detail?id=001');
```

9. `referrer`에서 도메인만 뽑습니다. `[s]?`는 http와 https를 모두, `([^/]+)`는 `/`가 나오기 전까지의 문자를 그룹으로 가져옵니다.

```sql
SELECT stamp,
       substring(referrer FROM 'http[s]?://([^/]+)') AS referrer_host
FROM access_log;
```

> [!OUTPUT]
> ```
> stamp               | referrer_host
> 2025-06-01 12:12:00 | www.asomebi.com
> 2025-06-01 12:12:01 | www.asomebi.net
> 2025-06-01 12:12:01 | www.other.com
> ```

10. `url`에서 도메인, 경로, 콘텐츠 ID를 한 번에 뽑습니다. `([^?]+)`는 `?`가 나오기 전까지의 문자열입니다.

```sql
SELECT stamp,
       substring(url FROM 'http[s]?://([^/]+)')       AS url_host,
       substring(url FROM 'http[s]?://[^/]+/([^?#]+)') AS url_path,
       substring(url FROM 'id=([0-9]+)')              AS content_id
FROM access_log;
```

> [!OUTPUT]
> ```
> url_host        | url_path     | content_id
> www.asomebi.com | video/detail | 001
> www.asomebi.com | video        |
> www.asomebi.com | book/detail  | 001
> ```

11. `split_part`로 `/` 기준 N번째 조각을 가져옵니다. `http://www.a.com/video/detail`을 `/`로 나누면 1번은 `http:`, 2번은 빈 문자열, 3번은 도메인, 4번은 첫 경로입니다.

```sql
SELECT stamp, split_part(url, '/', 3) AS part_3, split_part(url, '/', 4) AS part_4
FROM access_log;
```

> [!NOTE] 확인 기준
>
> 두 번째 행은 `id=`가 없으므로 `content_id`가 비어 있어야(NULL) 하고, `part_4`는 세 행 모두 `video`, `video#ref`, `book` 순서로 나와야 합니다.

✅ **태스크 완료**: 실제 로그 형태의 문자열에서 분석에 필요한 값을 추출했습니다.

## 태스크 4: 숫자, 날짜, NULL, 형 변환

### 4.1 숫자 함수

12. 반올림·올림·내림·절댓값·나머지를 계산합니다.

```sql
SELECT rental_rate, round(rental_rate, 0) AS rounded FROM film LIMIT 3;
SELECT replacement_cost, ceil(replacement_cost), floor(replacement_cost) FROM film LIMIT 3;
SELECT title, abs(replacement_cost - 20) AS diff FROM film LIMIT 3;
SELECT customer_id, mod(customer_id, 5) AS group_num FROM customer LIMIT 6;
```

### 4.2 날짜·시간 함수

13. 현재 시각, 날짜 부분 추출, 경과 기간, 서식, 날짜 더하기를 해 봅니다.

```sql
SELECT now(), current_date;
SELECT rental_date, date_part('year', rental_date) AS year FROM rental LIMIT 3;
SELECT create_date, age(now(), create_date) AS period FROM customer LIMIT 3;
SELECT to_char(payment_date, 'YYYY-MM-DD') AS paid_on FROM payment LIMIT 3;
SELECT rental_date, rental_date + interval '7 days' AS due_date FROM rental LIMIT 3;
```

> [!NOTE] 시간대
>
> RDS PostgreSQL의 기본 시간대는 **UTC**입니다. `now()`가 한국 시간보다 9시간 이르게 보이면 정상입니다. 한국 시간으로 보려면 `SELECT now() AT TIME ZONE 'Asia/Seoul';`을 씁니다.

### 4.3 NULL 처리: coalesce와 nullif

14. `coalesce(a, b, ...)`는 **첫 번째로 NULL이 아닌 값**을, `nullif(a, b)`는 **두 값이 같으면 NULL**을 돌려줍니다.

```sql
SELECT address, coalesce(address2, 'Unknown') AS address2 FROM address LIMIT 5;
SELECT nullif(5, 5) AS same, nullif(5, 3) AS diff;
SELECT 100 / nullif(0, 0) AS safe_divide;    -- 0으로 나누기 오류 대신 NULL
```

> [!OUTPUT]
> ```
> same | diff        safe_divide
>      | 5           (null)
> ```

### 4.4 형 변환

15. PostgreSQL은 `CAST(값 AS 타입)`과 축약형 `값::타입`을 모두 지원합니다.

```sql
SELECT '123'::int + 10 AS total;
SELECT CAST('2026-09-09' AS date) + interval '1 day' AS next_day;
```

✅ **태스크 완료**: 숫자·날짜를 변환하고 NULL과 자료형을 다루었습니다.

> [!TROUBLESHOOTING]
>
> | 증상 | 원인 | 확인·해결 |
> |---|---|---|
> | `invalid input syntax for type integer: "12a"` | 숫자가 아닌 문자열을 `::int`로 변환 | `regexp_replace`로 숫자만 남긴 뒤 변환 |
> | `division by zero` | 분모가 0 | `nullif(분모, 0)`으로 감싸기 |
> | `substring` 결과가 모두 NULL | 패턴의 그룹 `( )` 위치가 틀림 | 그룹 없이 먼저 실행해 매칭 여부를 확인한 뒤 그룹을 추가 |
> | `relation "access_log" already exists` | 이전에 만든 테이블 | `DROP TABLE IF EXISTS access_log;`부터 다시 실행 |

### 제출

| 항목 | 내용 |
|---|---|
| SQL 1 | 고객 이메일에서 `username`과 `domain`을 분리해 5건 |
| SQL 2 | `access_log.referrer`에서 쿼리 문자열의 `k1` 값(`v1`)만 추출 |
| SQL 3 | `rental`에서 대여일·반납일과 실제 대여 기간(`return_date - rental_date`), 반납일이 없으면 `'미반납'` 표시 |

## 리소스 정리

> [!WARNING]
> 실습이 끝나면 **반드시** RDS 인스턴스를 중지합니다. 다음 주차에도 사용하므로 삭제하지 않습니다.

### 태스크 1: 연습 테이블 삭제

1. Query Tool에서 `DROP TABLE IF EXISTS access_log;`를 실행합니다.

### 태스크 2: 인스턴스 중지

2. **RDS 콘솔 → 데이터베이스**에서 `cd-pg-1234`를 선택하고 [[작업]] → **일시적으로 중지**를 클릭합니다.
3. 상태가 **중지 중 → 중지됨**으로 바뀌는지 확인합니다.

✅ **리소스 정리 완료**: 연습 테이블을 지우고 인스턴스를 중지했습니다.

## 💡 핵심 포인트 정리

✂️
**문자열은 쪼개고 찾고 바꾼다**
split_part·position·replace·trim으로 대부분의 정제가 됩니다.

🧩
**정규 표현식은 그룹으로 추출**
`substring(col FROM 'http[s]?://([^/]+)')`처럼 괄호 안만 뽑습니다.

🕳️
**NULL은 coalesce, 0 나누기는 nullif**
없는 값은 대체값으로, 위험한 분모는 NULL로 바꿉니다.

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
| 태스크 1·2 | 셀 2~3: 문자열·정규식 쿼리 | 코랩 → RDS |
| 태스크 3 | 셀 4: `access_log` 생성(`conn.cursor().execute`) 후 추출 쿼리 | 코랩 → RDS |
| 태스크 4 | 셀 5: 숫자·날짜·NULL·형 변환 | 코랩 → RDS |
| 정리 | 셀 6: `DROP TABLE access_log` | 코랩 → RDS |

> [!WARNING] 권한과 비용
>
> DB 암호는 코드에 쓰지 말고 **보안 비밀**에서 불러옵니다. 5432 포트를 `0.0.0.0/0`으로 열어 둔 채 두면 누구나 접속을 시도할 수 있으므로, 실습이 끝나면 인바운드 규칙을 **내 IP**로 되돌리고 인스턴스를 중지합니다.
