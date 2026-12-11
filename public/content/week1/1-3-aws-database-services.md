---
title: 'AWS 데이터베이스 서비스'
week: 1
session: 3
awsServices:
  - Amazon RDS
  - Amazon Aurora
  - Amazon DynamoDB
  - Amazon ElastiCache
  - Amazon DocumentDB
  - Amazon Neptune
learningObjectives:
  - AWS의 다양한 데이터베이스 서비스를 설명할 수 있습니다.
  - 사용 목적에 맞는 데이터베이스 서비스를 선택할 수 있습니다.
  - 데이터베이스 유형별 대표 AWS 서비스를 짝지을 수 있습니다.
---

> [!TIP]
> AWS는 "하나의 DB로 모든 일을 처리"하지 않고 **목적별 데이터베이스(Purpose-built Database)**를 제공합니다. 이 차시에서는 관계형, 키-값, 문서, 인메모리, 그래프, 시계열, 원장, 검색, 벡터 DB의 특징과 AWS 서비스를 짝지어 봅니다. 교안 `01-3_AWS_Database_Services`를 함께 봅니다.

## 1. AWS 데이터베이스 서비스 한눈에 보기

| 유형 | 데이터 모양 | AWS 서비스 | 대표 사용 사례 |
|---|---|---|---|
| 관계형(Relational) | 행과 열의 테이블, 테이블 간 관계 | Amazon RDS, Amazon Aurora, Amazon Redshift(분석) | 주문·회원·회계, 전통적 업무 시스템 |
| 키-값(Key-Value) | 키 하나에 값 하나 | Amazon DynamoDB | 세션, 장바구니, 게임 점수 |
| 문서(Document) | JSON 문서 | Amazon DocumentDB(MongoDB 호환) | 사용자 프로필, 상품 카탈로그, CMS |
| 인메모리(In-Memory) | 메모리의 키-값 | Amazon ElastiCache, Amazon MemoryDB | 캐시, 순위표, 실시간 세션 |
| 그래프(Graph) | 노드와 관계(에지) | Amazon Neptune | 소셜 네트워크, 추천, 사기 탐지 |
| 시계열(Time Series) | 시간 순서의 측정값 | Amazon Timestream | IoT 센서, 모니터링 지표 |
| 원장(Ledger) | 변경 불가능한 기록 | Amazon QLDB(지원 종료) | 금융 거래 이력, 감사 로그 |
| 검색(Search) | 역색인된 문서 | Amazon OpenSearch Service | 로그 검색, 사이트 검색 |
| 벡터(Vector) | 고차원 수치 벡터 | OpenSearch k-NN, RDS·Aurora PostgreSQL pgvector, Amazon Bedrock Knowledge Bases | 의미 검색, 유사 이미지, RAG |

> [!CONCEPT] 왜 목적별 데이터베이스일까?
>
> 데이터 구조와 접근 방식이 다르면 가장 빠르고 저렴한 저장 방식도 다릅니다. "주문 한 건을 정확히 기록"하는 일과 "친구의 친구를 찾는" 일, "센서 값 1억 건을 시간순으로 집계"하는 일은 서로 다른 엔진이 잘합니다. 현대 애플리케이션은 한 서비스 안에서 여러 DB를 함께 쓰는 경우가 많습니다.

## 2. 관계형 데이터베이스

**Amazon RDS**는 기존에 많이 쓰던 DB 엔진(MySQL, PostgreSQL, MariaDB, Oracle, SQL Server, IBM Db2)을 관리형으로 제공합니다. **Amazon Aurora**는 AWS가 클라우드에 맞게 만든 MySQL·PostgreSQL 호환 엔진입니다.

- ACID 트랜잭션과 SQL을 지원합니다
- 테이블 간 관계(기본 키·외래 키)로 데이터 중복을 줄입니다
- 이 과목은 **RDS for PostgreSQL**을 주 실습 환경으로 씁니다(2주차부터)

### 2.1 OLTP와 OLAP

| 구분 | OLTP(Online Transaction Processing) | OLAP(Online Analytical Processing) |
|---|---|---|
| 목적 | 실시간 입력·수정·삭제·조회 | 대량 데이터 분석, 통계·보고서 |
| 작업 형태 | 짧은 트랜잭션이 아주 많음 | 큰 읽기와 대량 적재 |
| 예 | 상거래 주문, 계좌 입출금 | "지난 분기 가장 많이 팔린 제품 유형" |
| AWS 서비스 | Amazon RDS, Amazon Aurora | Amazon Redshift(데이터 웨어하우스) |

OLTP와 OLAP은 7-1 차시에서 SQL과 함께 다시 다룹니다.

## 3. NoSQL 데이터베이스

### 3.1 키-값: Amazon DynamoDB

고유한 키로 값을 저장하고 키로 바로 찾습니다. 테이블 스키마를 미리 정하지 않아도 되고, 파티셔닝으로 수평 확장합니다. DynamoDB는 서버를 관리할 필요 없는 **서버리스** 방식으로 운영되며 13주차에서 직접 실습합니다.

> [!NOTE] 서버리스(Serverless)
>
> 개발자가 서버를 직접 프로비저닝하거나 관리하지 않고도 애플리케이션을 만들고 실행할 수 있게 하는 클라우드 네이티브 개발 모델입니다. 용량 계획, 패치, 확장을 서비스가 대신합니다.

### 3.2 문서: Amazon DocumentDB

JSON 형식 문서를 그대로 저장합니다. 문서마다 필드 구성이 달라도 되고, 중첩 구조를 한 문서에 담을 수 있습니다.

```json
{
  "userId": "u001",
  "name": "Alice",
  "address": { "city": "Seoul", "zipcode": "12345" },
  "orders": [
    { "orderId": "o001", "item": "book", "qty": 2 },
    { "orderId": "o002", "item": "pen",  "qty": 5 }
  ]
}
```

관계형이라면 `users`, `addresses`, `orders` 세 테이블로 나누고 JOIN해야 할 데이터를 문서 하나로 읽습니다.

### 3.3 인메모리: ElastiCache와 MemoryDB

디스크가 아닌 **메모리(RAM)**에 데이터를 두어 마이크로초~밀리초 단위로 응답합니다.

| 서비스 | 역할 | 사용 사례 |
|---|---|---|
| Amazon ElastiCache(Valkey·Redis OSS·Memcached) | 기존 DB 앞의 **캐시**로 부하 분산 | 쿼리 결과 캐싱, 세션 저장 |
| Amazon MemoryDB | 내구성을 갖춘 **주 데이터베이스**로 사용 가능 | 실시간 순위표, 빠른 IoT 데이터 저장 |

### 3.4 그래프: Amazon Neptune

데이터 자체보다 **데이터 사이의 관계**가 중심입니다. Property Graph와 RDF 모델을 지원합니다.

- "친구의 친구 중 나와 관심사가 비슷한 사람은 누구인가?"
- "이 사용자는 몇 단계를 거쳐 유명 인플루언서와 연결되는가?"
- "이 영화를 본 사람은 이 영화도 좋아했습니다"(추천), 지식 그래프, 사기 탐지

### 3.5 시계열: Amazon Timestream

시간 순서로 쌓이는 이벤트를 빠르게 넣고 조회합니다. 최근 데이터는 빠른 저장소에, 오래된 데이터는 저렴한 저장소에 자동으로 계층화합니다. IoT 센서, 애플리케이션 지표, 주식 시세 분석에 씁니다.

### 3.6 원장: Amazon QLDB

기록을 고칠 수 없게(불변, Immutability) 저장하고 모든 변경 이력을 암호학적으로 검증할 수 있게 한 DB입니다. 금융 거래 기록, 규정 준수 감사, 공급망 추적에 쓰였습니다.

> [!IMPORTANT] QLDB 지원 종료
>
> AWS는 Amazon QLDB의 지원을 **2025년 7월 31일**로 종료했습니다. 원장형 요구사항은 현재 Aurora PostgreSQL의 감사·이력 테이블 설계 등으로 대체합니다. 개념(불변 원장)은 시험 범위에 포함되지만 새로 만드는 실습은 하지 않습니다.

### 3.7 검색: Amazon OpenSearch Service

저장보다 **빠르게 찾는 것**이 목적입니다. 역색인(Inverted Index)으로 문장·로그에서 단어를 찾고, 결과를 대시보드로 시각화합니다. 로그 분석, 보안 이벤트 분석, 사이트 내 검색에 씁니다.

### 3.8 벡터 데이터베이스

텍스트·이미지를 AI 모델로 **임베딩(고차원 숫자 벡터)**해 저장하고, 가까운 벡터를 찾아 **의미가 비슷한** 데이터를 검색합니다.

| 사용 사례 | 설명 |
|---|---|
| 추천 시스템 | 사용자 행동 벡터와 가까운 상품 추천 |
| 이미지 검색 | 이미지를 벡터로 바꿔 비슷한 이미지 찾기 |
| 자연어(의미) 검색 | 질문 문장과 의미가 가까운 문서 찾기, 생성형 AI의 RAG |
| 이상 탐지 | 평소 패턴 벡터와 멀리 떨어진 이벤트 탐지 |

AWS에서는 **OpenSearch Service의 k-NN 검색**, **RDS·Aurora PostgreSQL의 `pgvector` 확장**, **Amazon Bedrock Knowledge Bases**로 벡터 검색을 구현합니다. 이 과목에서 쓰는 PostgreSQL도 확장만 설치하면 벡터 DB로 쓸 수 있습니다.

## 4. 서비스 선택 기준

| 질문 | "예"이면 |
|---|---|
| 데이터 간 관계가 많고 트랜잭션 정확성이 중요한가? | RDS, Aurora |
| 키 하나로 대량의 읽기·쓰기를 아주 빠르게 해야 하는가? | DynamoDB |
| 필드 구성이 자주 바뀌는 JSON 문서인가? | DocumentDB |
| 같은 조회가 반복되어 DB 부하를 줄여야 하는가? | ElastiCache |
| "연결"을 여러 단계 따라가는 질의가 핵심인가? | Neptune |
| 시간순 측정값을 대량으로 쌓고 집계하는가? | Timestream |
| 수십억 행을 집계하는 분석·보고서가 목적인가? | Redshift |
| 텍스트 검색이나 로그 분석이 목적인가? | OpenSearch Service |
| 의미가 비슷한 데이터를 찾아야 하는가? | pgvector, OpenSearch k-NN |

## 5. 실습: 콘솔에서 데이터베이스 서비스 둘러보기

이번 실습은 리소스를 만들지 않으므로 비용이 들지 않습니다.

### 태스크 1: 서비스 콘솔 찾기

1. [AWS Management Console](https://console.aws.amazon.com/)에 로그인하고 리전이 **서울**인지 확인합니다.
2. 왼쪽 위 **서비스(☰)** 메뉴 → **데이터베이스** 범주를 엽니다.
3. 범주에 표시된 서비스 목록을 확인합니다.
4. 상단 검색창에 `RDS`를 입력해 RDS 콘솔을 열고 [[데이터베이스 생성]]을 누른 뒤 **엔진 옵션**에 나오는 엔진 종류만 확인하고 **취소**합니다.

> [!NOTE] 확인 기준
>
> 데이터베이스 범주에서 Aurora and RDS, DynamoDB, ElastiCache, DocumentDB, Neptune 등이 보이고, RDS 엔진 옵션에 Aurora(MySQL 호환), Aurora(PostgreSQL 호환), MySQL, MariaDB, PostgreSQL, Oracle, Microsoft SQL Server, IBM Db2가 보이면 됩니다.

### 태스크 2: DB-Engines 순위 확인

5. [DB-Engines Ranking](https://db-engines.com/en/ranking)을 열고 상위 10개 DB와 각각의 유형(Relational, Document, Key-value 등)을 확인합니다.

### 제출

| 항목 | 내용 |
|---|---|
| 캡처 | RDS **엔진 옵션** 화면 |
| 표 작성 | DB-Engines 상위 5개 DB의 이름, 유형, 같은 유형의 AWS 서비스 |
| 서술 | 배달 앱을 만든다고 가정하고, 주문·실시간 배달 위치·메뉴 검색에 각각 어떤 AWS DB를 쓸지 이유와 함께 작성 |

✅ **실습 완료**: AWS 데이터베이스 서비스 위치와 RDS 지원 엔진을 확인했습니다.

## 6. 확인 문제

1. 사용자 로그인 세션처럼 키 하나로 빠르게 읽고 쓰는 데이터에 알맞은 AWS 서비스 두 가지는?
2. OLTP와 OLAP 중 Amazon Redshift가 주로 처리하는 것은 무엇이고, 그 이유는?
3. "이 상품을 산 사람이 함께 산 상품"을 여러 단계로 찾는 추천 기능에 가장 알맞은 DB 유형은?

> [!NOTE] 정답 확인
>
> 1. Amazon DynamoDB(키-값), Amazon ElastiCache(인메모리 캐시)
> 2. OLAP입니다. Redshift는 대량 데이터를 집계·분석하는 데이터 웨어하우스이기 때문입니다.
> 3. 그래프 DB(Amazon Neptune)입니다.

## 💡 핵심 포인트 정리

🧰
**목적별 데이터베이스**
데이터 모양과 접근 방식에 맞는 DB를 골라 함께 씁니다.

🐘
**이 과목의 중심은 RDS PostgreSQL**
관계형 DB와 SQL을 RDS에서, NoSQL은 13주차 DynamoDB에서 실습합니다.

⚖️
**OLTP는 RDS, OLAP은 Redshift**
짧은 트랜잭션과 대량 분석은 서로 다른 엔진이 잘합니다.
