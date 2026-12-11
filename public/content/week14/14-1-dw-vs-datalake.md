---
title: '데이터 웨어하우스와 데이터 레이크'
week: 14
session: 1
awsServices:
  - Amazon Redshift
  - Amazon S3
  - AWS Glue
  - Amazon Athena
learningObjectives:
  - 데이터 웨어하우스의 3계층 구조와 ETL, 스타·스노우플레이크 스키마를 설명할 수 있습니다.
  - 데이터 레이크의 특징과 ELT, 배치·스트리밍·실시간 처리의 차이를 설명할 수 있습니다.
  - 데이터 웨어하우스·데이터 레이크·레이크하우스를 비교하고 AWS 서비스와 연결할 수 있습니다.
  - 데이터 레이크 구축 전에 확인할 요소(형태·규모·성능·품질·리소스)를 나열할 수 있습니다.
---

> [!TIP]
> 지금까지 다룬 RDS PostgreSQL과 DynamoDB는 주문·결제처럼 **서비스를 운영하는 DB(OLTP)**입니다. 회사는 이렇게 쌓인 데이터를 모아 "지난달 카테고리별 매출", "이탈 가능성이 큰 고객" 같은 **분석**을 합니다. 분석용 데이터를 어떻게 모으고 저장할지에 따라 **데이터 웨어하우스**와 **데이터 레이크**로 나뉩니다. 이 차시에서는 두 방식을 비교하고, dvdrental로 작은 데이터 마트를 만들어 봅니다. 교안 `14-1_데이터 웨어하우스vs데이터 레이크`를 함께 봅니다.

## 1. 데이터 웨어하우스(Data Warehouse)

**데이터 웨어하우스(DW)**는 여러 운영 시스템의 데이터를 정제·통합해 분석과 의사 결정에 쓰도록 모아 둔 저장소입니다. 전통적으로 3계층 구조를 가집니다.

| 계층 | 구성 | 하는 일 |
|---|---|---|
| Top Tier | BI·리포트·쿼리·데이터 마이닝 도구 | 사용자가 결과를 조회·시각화 |
| Middle Tier | OLAP 서버 | 분석하기 좋은 다차원 구조(큐브)로 변환·제공 |
| Bottom Tier | DW 데이터베이스 서버 | 운영 DB에서 데이터를 ETL로 받아 저장 |

**ETL**은 DW에 데이터를 넣는 표준 절차입니다.

| 단계 | 의미 | 예 |
|---|---|---|
| Extract(추출) | 여러 시스템(ERP, CRM, 쇼핑몰 DB)에서 필요한 데이터를 꺼냄 | 주문 내역 추출 |
| Transform(변환) | 분석용으로 정제·통일 | 날짜 형식·통화 단위 통일, 중복 제거 |
| Load(적재) | DW에 저장 | 매출 팩트 테이블에 적재 |

운영 DB에 부담을 주지 않도록 사용량이 적은 **야간 배치**로 실행하는 것이 일반적이고, 실시간이 필요하면 **CDC(Change Data Capture)**로 변경분만 보냅니다.

> [!CONCEPT] 왜 운영 DB와 분석 DB를 나눌까?
>
> 7-1에서 본 것처럼 OLTP는 짧은 거래를 많이 처리하도록 **정규화**하고, OLAP는 많은 행을 읽어 집계하도록 **비정규화**합니다. 같은 DB에서 무거운 집계를 돌리면 주문·결제가 느려지고, 정규화된 테이블을 매번 JOIN하면 분석도 느립니다. 그래서 운영 DB → (ETL) → DW로 분리합니다.

| 구분 | 스노우플레이크 스키마 | 스타 스키마 |
|---|---|---|
| 모양 | 차원 테이블이 다시 여러 테이블로 나뉜 눈꽃 모양 | 가운데 **팩트**, 주변에 **차원** 테이블 |
| 중복 | 거의 없음(정규화) | 일부 있음(비정규화) |
| 장점 | 무결성, 저장 공간 절약 | JOIN이 적어 조회가 빠름 |
| 쓰임 | 운영에 가까운 모델 | 분석·데이터 마트 |

> [!NOTE] DW의 한계
>
> 단일 노드에서 **Scale-up**으로 키워야 하고 특정 벤더 제품에 묶이기 쉬우며, 로그·이미지·JSON 같은 다양한 데이터를 담기 어렵습니다. 빅데이터의 3V인 **규모(Volume)·다양성(Variety)·속도(Velocity)**가 커지면서 이 한계가 데이터 레이크 등장의 배경이 되었습니다. 오늘날의 클라우드 DW(예: **Amazon Redshift**)는 여러 노드로 수평 확장(Scale-out)하고 S3의 데이터도 직접 조회해 이 한계를 상당 부분 줄였습니다.

## 2. 데이터 레이크(Data Lake)

**데이터 레이크**는 정형·반정형·비정형 원본 데이터(raw data)를 **가공하지 않고 그대로** 저장하는 단일 저장소입니다. AWS에서는 보통 **Amazon S3**를 저장소로 쓰고, **AWS Glue**(데이터 카탈로그·ETL), **Amazon Athena**(S3 데이터를 SQL로 조회), **AWS Lake Formation**(권한·거버넌스)을 함께 씁니다.

| 특징 | 설명 |
|---|---|
| 원본 유지 | 수집한 그대로 저장, 필요할 때 다양한 방법으로 다시 가공 |
| 정보 손실 최소화 | 집계·요약 과정이 없어 세부 정보가 남음 |
| 분석 자유와 복잡성 | 다양한 관점의 분석이 가능하지만 원본이 복잡해 잘못 해석할 위험 |
| 전문 지식 필요 | 통계·도메인 이해가 필요, 신뢰할 수 있는 데이터 마트를 만들어 공유 |

데이터 레이크는 **ELT**를 씁니다. 먼저 그대로 적재(Load)하고, 분석할 때 변환(Transform)합니다. CSV, JSON, Parquet, ORC 같은 다양한 형식을 분산 저장소(HDFS, S3)에 두고 Apache Spark·Hadoop으로 여러 서버에서 나눠 처리(Scale-out)합니다. 스트리밍 데이터는 **Apache Kafka**(AWS에서는 Amazon MSK나 Kinesis) 같은 메시지 큐로 받아 저장과 처리를 분리(디커플링)합니다.

| 구분 | 배치 처리 | 스트리밍 처리 | 실시간 처리 |
|---|---|---|---|
| 방식 | 모아서 일괄 처리 | 흐르는 데이터를 순차 처리 | 이벤트 발생 즉시 처리 |
| 허용 지연 | 수 분~수 시간 | 수 초~수 분 | 수 밀리초~1초 |
| 기술 예 | Hadoop, Spark, ETL 도구 | Kafka + Spark Streaming, Flink | 초고속 메시지 큐, 인메모리 DB |
| 사용 예 | 월간 리포트, 정산 | 클릭 스트림 분석, IoT 수집 | 심박 이상 감지, 자동 매매 |

> [!CONCEPT] 스키마는 언제 정할까?
>
> DW는 저장하기 전에 구조를 정하는 **Schema-on-Write**, 데이터 레이크는 읽을 때 구조를 해석하는 **Schema-on-Read**입니다. Schema-on-Write는 들어온 데이터가 깨끗하지만 새 형식이 생기면 설계를 바꿔야 하고, Schema-on-Read는 무엇이든 받지만 읽는 사람이 구조를 이해해야 합니다. 아래 실습 태스크 2에서 PostgreSQL의 `jsonb`로 Schema-on-Read를 흉내 내 봅니다.

| 구축 방식 | 장점 | 단점 |
|---|---|---|
| 온프레미스 | 리소스 통제, 거버넌스·규정 준수, 벤더 락인 없음 | 전문 인력·초기 비용·오픈소스 기술 내재화 부담 |
| 클라우드 | 빠른 구축, 유연한 확장·축소, 보안·인증 기능, 낮은 진입 장벽 | 지속 비용, 서비스 락인, 레거시 통합 어려움 |
| 하이브리드 | 두 환경의 장점(민감 데이터는 온프레미스, 나머지는 클라우드), 급증 워크로드 대응 | 두 환경의 기술·인력, 동기화·네트워크 지연·데이터 이동 비용 |

## 3. 데이터 웨어하우스 vs 데이터 레이크 vs 레이크하우스

| 구분 | 데이터 웨어하우스 | 데이터 레이크 |
|---|---|---|
| 데이터 형태 | 정제·가공된 정형 데이터 | 원본 그대로, 정형·반정형·비정형 모두 |
| 스키마 | Schema-on-Write | Schema-on-Read |
| 저장 방식 | 변환(정제·요약) 후 저장 | 수집 즉시 저장 |
| 정보 손실 | 집계 과정에서 있을 수 있음 | 없음 |
| 사용 난이도 | 비교적 쉬움(SQL·BI) | 높음(전문가 필요) |
| 저장 비용 | 상대적으로 비쌈 | 저렴(객체 스토리지) |
| 주 사용 | BI, 경영 리포트, KPI | 머신러닝 학습, 탐색 분석, 스트리밍 |
| AWS 예 | Amazon Redshift | Amazon S3 + Glue + Athena |

**레이크하우스(Lakehouse)**는 두 방식을 합친 형태입니다. 데이터 레이크의 저렴한 저장소에 **ACID 트랜잭션**을 지원하는 테이블 형식(Apache Iceberg, Delta Lake 등)을 얹어, 하나의 저장소로 BI·스트리밍·머신러닝을 모두 지원합니다. 시대 흐름으로는 DW(1980년대) → 데이터 레이크(2010년대) → 레이크하우스(2020년대)입니다.

## 4. 데이터 레이크 구축 전에 확인할 것

| 요소 | 확인 질문 예 |
|---|---|
| 데이터 유형 | 관계형 DB, 시스템 로그, 사용자 활동 로그, 웹·SNS, 이미지·동영상, 오픈 API, IoT 중 무엇이 많은가? |
| 데이터 규모 | 하루 유입량·레코드 수, 피크 시 초당 유입량, 1·5·10년 후 총량은? |
| 성능(처리량) | 정해진 시간까지 처리해야 하는 데이터, 한 번에 처리할 크기, 동시 작업 수, SLA는? |
| 성능(지연) | 동시 사용자 수, 스캔 쿼리와 집계 쿼리 비율, 허용 지연 시간은? |
| 품질 | 정확성·완전성·일관성·적시성을 어느 수준까지 요구하는가? |
| 리소스 | BI 엔지니어·개발자·분석가 구성, 하둡·오픈소스 경험, 관리형 서비스 활용 여부, 인프라 사양은? |

## 5. 실습: dvdrental로 데이터 마트와 Schema-on-Read 체험

dvdrental(OLTP, 정규화)에서 **월별·카테고리별 매출 마트**를 만들고, `jsonb`로 원본 이벤트를 저장해 읽을 때 해석해 봅니다. 추가 AWS 서비스 비용은 없습니다(RDS 인스턴스 실행 시간 제외).

### 태스크 1: 스타 스키마 관점으로 마트 만들기

1. `cd-pg-1234`를 시작하고 pgAdmin에서 `dvdrental` Query Tool을 엽니다.
2. `payment`를 **팩트**, 날짜·카테고리를 **차원**으로 보고 요약 테이블(데이터 마트)을 만듭니다.

```sql
CREATE TABLE mart_monthly_category_sales AS
SELECT to_char(p.payment_date, 'YYYY-MM') AS sales_month,
       c.name                              AS category,
       count(*)                            AS payments,
       sum(p.amount)                       AS sales
FROM payment p
JOIN rental r         ON r.rental_id    = p.rental_id
JOIN inventory i      ON i.inventory_id = r.inventory_id
JOIN film_category fc ON fc.film_id     = i.film_id
JOIN category c       ON c.category_id  = fc.category_id
GROUP BY 1, 2;

SELECT * FROM mart_monthly_category_sales ORDER BY sales_month, sales DESC;
SELECT sum(payments) AS total_payments, sum(sales) AS total_sales FROM mart_monthly_category_sales;
```

> [!NOTE] 확인 기준
>
> 마지막 쿼리가 `14596`건, `61312.04`로 원본 `payment` 테이블의 전체 건수·합계와 같으면 성공입니다. 다섯 테이블을 JOIN하던 질문이 이제 **테이블 하나**를 읽는 것으로 바뀌었습니다. 이것이 ETL로 미리 만들어 두는 데이터 마트의 장점이고, 대신 원본이 바뀌면 다시 만들어야 합니다.

### 태스크 2: jsonb로 Schema-on-Read 흉내 내기

3. 구조가 서로 다른 원본 이벤트를 그대로 저장합니다.

```sql
CREATE TABLE raw_events (id serial PRIMARY KEY, payload jsonb);

INSERT INTO raw_events (payload) VALUES
 ('{"type":"click","user":"u01","page":"/film/1"}'),
 ('{"type":"rent","user":"u02","film_id":7,"amount":2.99}'),
 ('{"type":"click","user":"u01","page":"/film/7","device":"mobile"}');
```

4. 읽을 때 필요한 키만 골라 해석합니다.

```sql
SELECT payload->>'type'   AS event_type,
       payload->>'user'   AS user_id,
       payload->>'page'   AS page,
       (payload->>'amount')::numeric AS amount,
       payload->>'device' AS device
FROM raw_events
ORDER BY id;
```

> [!OUTPUT]
> ```
>  event_type | user_id |  page   | amount | device
> ------------+---------+---------+--------+--------
>  click      | u01     | /film/1 |        |
>  rent       | u02     |         |   2.99 |
>  click      | u01     | /film/7 |        | mobile
> ```

5. 실습 테이블을 지우고 인스턴스를 **일시적으로 중지**합니다.

```sql
DROP TABLE mart_monthly_category_sales;
DROP TABLE raw_events;
```

### 제출

| 항목 | 내용 |
|---|---|
| 마트 | 태스크 1의 합계 검증 결과와 매출 1위 카테고리가 나온 화면 |
| 비교 | 태스크 1(Schema-on-Write)과 태스크 2(Schema-on-Read)의 장단점을 각각 2문장 |

✅ **실습 완료**: 데이터 마트를 만들고 Schema-on-Read를 체험했습니다.

## 6. 확인 문제

1. ETL과 ELT의 차이는 무엇이며, 각각 어떤 저장소와 잘 맞나요?
2. 스타 스키마가 스노우플레이크 스키마보다 분석 조회에 유리한 이유는 무엇인가요?
3. "원본 로그를 몇 년 보관했다가 나중에 머신러닝 학습에 쓰고 싶다"면 DW와 데이터 레이크 중 어디에 저장하는 것이 좋을까요?

> [!NOTE] 정답 확인
>
> 1. ETL은 변환한 뒤 적재(DW에 적합), ELT는 원본을 먼저 적재하고 필요할 때 변환(데이터 레이크에 적합)합니다.
> 2. 팩트 주변에 비정규화된 차원 테이블이 한 단계로 붙어 있어 JOIN 수가 적기 때문입니다.
> 3. 데이터 레이크입니다. 원본을 저렴하게 손실 없이 보관하고 Schema-on-Read로 나중에 원하는 형태로 가공할 수 있습니다.

## 💡 핵심 포인트 정리

🏛️
**DW = 정제된 분석 저장소**
ETL로 정제한 정형 데이터를 스타 스키마로 모아 BI·리포트를 빠르게 지원합니다(AWS: Redshift).

🌊
**데이터 레이크 = 원본 그대로**
모든 형식의 원본을 ELT·Schema-on-Read로 저장해 머신러닝과 탐색 분석에 씁니다(AWS: S3 + Glue + Athena).

🏠
**레이크하우스 = 둘의 결합**
레이크 저장소에 ACID 테이블 형식을 얹어 하나의 저장소로 BI와 AI를 함께 지원합니다.
