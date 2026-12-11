---
title: 'Amazon RDS 개요'
week: 2
session: 1
awsServices:
  - Amazon RDS
  - Amazon Aurora
learningObjectives:
  - RDS에서 지원하는 데이터베이스 엔진과 특장점을 설명할 수 있습니다.
  - 다중 AZ DB 인스턴스와 다중 AZ DB 클러스터를 구분할 수 있습니다.
  - 데이터베이스 마이그레이션의 의미를 이해합니다.
---

> [!TIP]
> 이 차시에서는 **Amazon RDS(Relational Database Service)**가 무엇을 대신 관리해 주는지, 어떤 DB 엔진을 고를 수 있는지, 장애에 대비한 **다중 AZ(Multi-AZ)** 배포가 어떻게 다른지 정리합니다. 다음 차시에서 실제로 RDS PostgreSQL을 만들 때 이 선택지들을 그대로 만나게 됩니다. 교안 `02-1_AWS RDS 개요`를 함께 봅니다.

## 1. Amazon RDS란?

Amazon RDS는 AWS가 제공하는 **관리형 관계형 데이터베이스 서비스**입니다. 서비스 모델로 보면 PaaS에 해당하며, 다른 클라우드에는 Azure Database, Google Cloud SQL 같은 비슷한 서비스가 있습니다.

| 작업 | 온프레미스(직접 설치) | Amazon RDS |
|---|---|---|
| 하드웨어 준비 | 직접 구매·설치 | AWS |
| OS·DB 엔진 설치와 패치 | 직접 | AWS(유지 관리 기간에 자동) |
| 백업 | 스크립트 작성·보관 | 자동 백업, 스냅샷 |
| 장애 조치 | 이중화 직접 구성 | 다중 AZ 설정 하나로 자동 |
| 모니터링 | 별도 도구 구축 | CloudWatch 지표 기본 제공 |
| 스키마 설계·SQL 튜닝 | 고객 | **고객** |

> [!CONCEPT] RDS가 대신하지 않는 일은?
>
> RDS가 서버와 엔진 운영을 맡아도 **테이블 설계, 인덱스, SQL 성능, 접근 권한(보안 그룹·DB 사용자)**은 여전히 고객의 책임입니다. 이 과목에서 SQL과 설계를 깊이 배우는 이유입니다.

## 2. RDS 지원 엔진

| 엔진 | 특징 | 라이선스·비용 |
|---|---|---|
| Amazon Aurora(MySQL 호환) | AWS 자체 개발. MySQL 대비 최대 5배 처리량, 최대 15개 읽기 복제본, 6개 사본을 3개 AZ에 저장 | 오픈 소스 호환, RDS보다 비쌈 |
| Amazon Aurora(PostgreSQL 호환) | PostgreSQL 대비 최대 3배 처리량, Aurora Serverless v2 지원 | 위와 같음 |
| MySQL | 가장 널리 쓰이는 오픈 소스 DB, LAMP 스택(Linux·Apache·MySQL·PHP)의 M. 2010년 Oracle이 인수 | 프리 티어 |
| PostgreSQL | 객체 관계형 기능, JSON·GIS(PostGIS) 등 고급 기능, MVCC로 동시성 제어가 뛰어남 | 프리 티어 |
| MariaDB | MySQL을 포크한 완전한 오픈 소스(GPL), 다양한 스토리지 엔진 | 프리 티어 |
| Oracle | 기업용 대표 DB, PL/SQL, 대규모 트랜잭션·DW | 라이선스 포함 또는 BYOL |
| Microsoft SQL Server | Windows 인증·.NET과 통합, T-SQL, SSIS·SSRS·SSAS | 라이선스 포함 |
| IBM Db2 | 메인프레임·대형 엔터프라이즈 시스템, OLTP와 OLAP | BYOL |

> [!NOTE] MVCC와 BYOL
>
> - **MVCC(Multi-Version Concurrency Control, 다중 버전 동시성 제어)**: 행의 여러 버전을 두어, 여러 사용자가 동시에 읽고 써도 서로 막지 않게 하는 기술입니다. PostgreSQL의 핵심 특징이며 10-1 차시에서 다시 다룹니다.
> - **BYOL(Bring Your Own License)**: 이미 보유한 상용 DB 라이선스를 클라우드로 가져와 쓰는 방식입니다.

### 2.1 MySQL과 MariaDB 비교

| 항목 | MySQL | MariaDB |
|---|---|---|
| 개발 주체 | Oracle Corporation | MariaDB Foundation(MySQL 창립자 주도) |
| 라이선스 | 커뮤니티판 GPL, 일부 기능은 상용(Enterprise) | 완전한 오픈 소스(GPL) |
| 스토리지 엔진 | InnoDB 중심 | InnoDB, Aria, ColumnStore 등 |
| 호환성 | 기준 | 높은 호환성을 유지하지만 점점 달라지는 중 |

### 2.2 엔진 선택 가이드

| 조건 | 추천 엔진 |
|---|---|
| 고성능 + 고가용성 + 빠른 자동 장애 조치 | Amazon Aurora |
| 저비용 + 오픈 소스 | MySQL, PostgreSQL, MariaDB |
| 고급 분석, GIS, JSON 처리 | **PostgreSQL** |
| 복잡한 트랜잭션 + PL/SQL 자산 | Oracle |
| Windows·.NET 생태계 | SQL Server |
| 메인프레임 기반 대형 시스템 | IBM Db2 |

이 표는 일반적인 기준이며, 어느 엔진도 모든 면에서 최고는 아닙니다. 이 과목은 분석용 SQL(윈도우 함수, CTE, JSON)을 폭넓게 지원하고 프리 티어로 쓸 수 있는 **PostgreSQL**을 사용합니다.

## 3. 배포 옵션과 다중 AZ

RDS 인스턴스를 만들 때 세 가지 배포 옵션 중 하나를 고릅니다.

| 배포 옵션 | 구성 | 장애 시 | 읽기 분산 | 적합한 환경 |
|---|---|---|---|---|
| 단일 AZ DB 인스턴스 | 한 AZ에 인스턴스 1개 | 인스턴스 복구까지 중단 | 없음 | 개발·테스트, **이 수업 실습** |
| 다중 AZ DB 인스턴스 | Primary 1개 + 다른 AZ에 Standby 1개 | Standby가 자동으로 Primary가 됨 | 없음(Standby는 읽기·쓰기 불가) | 고가용성이 필요한 운영 환경 |
| 다중 AZ DB 클러스터 | Writer 1개 + 다른 AZ에 읽기 가능한 Reader 2개 | Reader 중 하나로 빠르게 장애 조치 | Reader로 읽기 분산 | 높은 읽기 처리량과 고가용성이 모두 필요한 운영 환경 |

> [!CONCEPT] 왜 Standby는 읽을 수 없을까?
>
> 다중 AZ DB 인스턴스의 Standby는 Primary의 데이터를 **동기식으로 복제**받아 "대기"만 합니다. 목적이 장애 대비이지 성능 향상이 아니기 때문입니다. 읽기를 나누고 싶다면 **읽기 복제본(Read Replica)**이나 **다중 AZ DB 클러스터**를 씁니다. Aurora는 스토리지 자체가 3개 AZ에 복제되므로 다중 AZ가 기본입니다.

> [!WARNING] 비용
>
> 다중 AZ 옵션은 인스턴스가 2~3배가 되므로 비용도 그만큼 늘어납니다. 실습에서는 반드시 **단일 AZ**를 선택합니다.

## 4. 데이터베이스 마이그레이션

**마이그레이션(Migration)**은 데이터베이스를 한 환경에서 다른 환경으로 옮기는 작업입니다. 데이터만 복사하는 것이 아니라 **스키마(구조), DBMS 종류, 연결 방식, 운영 환경**까지 함께 바뀝니다.

| 유형 | 예 |
|---|---|
| 같은 DBMS 버전 업그레이드 | MySQL 5.7 → MySQL 8.0 |
| 이기종 DBMS | Oracle → PostgreSQL |
| 온프레미스 → 클라우드 | 사내 SQL Server → Amazon RDS for SQL Server |
| 클라우드 간 | AWS → Google Cloud |

### 4.1 일반적인 마이그레이션 단계

1. **사전 분석**: 현재 DB 크기, 객체, 사용 패턴 파악
2. **스키마 변환과 매핑**: 자료형·함수 차이 조정(이기종이면 AWS Schema Conversion Tool 활용)
3. **데이터 이전**: AWS DMS(Database Migration Service), 덤프·복원
4. **애플리케이션 연동 수정**: 접속 문자열, SQL 문법 차이 수정
5. **테스트와 정합성 검증**: 건수·합계 비교
6. **운영 전환과 모니터링**

> [!IMPORTANT] 주의 사항
>
> 마이그레이션은 성능 개선, 최신 기술 도입, 유지 보수 용이성 같은 이점이 있지만 **데이터 정합성 손실**, **다운타임**, 이기종 간 **SQL 호환성**(자료형, 함수 이름, 문법 차이) 문제를 반드시 계획해야 합니다.

## 5. 실습: RDS 생성 화면 미리 보기

이번 실습은 마지막에 **취소**하므로 리소스가 생기지 않고 비용도 들지 않습니다.

### 태스크 1: 엔진과 배포 옵션 확인

1. [AWS Management Console](https://console.aws.amazon.com/)에 로그인하고 리전이 **서울**인지 확인합니다.
2. 상단 검색창에 `RDS`를 입력해 **Aurora and RDS** 콘솔을 엽니다.
3. [[데이터베이스 생성]]을 클릭하고 **표준 생성**을 선택합니다.
4. **엔진 옵션**에서 **PostgreSQL**을 선택하고 **엔진 버전** 목록을 펼쳐 최신 버전을 확인합니다.
5. **템플릿**을 **프로덕션**으로 바꾸고 **가용성 및 내구성** 영역의 배포 옵션 세 가지 이름을 확인합니다.
6. 다시 **템플릿**을 **프리 티어**로 바꾸고 배포 옵션이 어떻게 달라지는지 확인합니다.
7. 맨 아래 [[취소]]를 클릭합니다.

> [!NOTE] 확인 기준
>
> 프로덕션 템플릿에서는 **다중 AZ DB 클러스터 배포**, **다중 AZ DB 인스턴스 배포**, **단일 AZ DB 인스턴스 배포**가 모두 보이고, 프리 티어 템플릿에서는 단일 AZ만 선택할 수 있어야 합니다.

### 제출

| 항목 | 내용 |
|---|---|
| 캡처 | 프로덕션 템플릿의 **가용성 및 내구성** 화면 |
| 서술 | 온라인 쇼핑몰 주문 DB에 어떤 엔진과 배포 옵션을 고를지, 2.2·3절의 표를 근거로 3문장 이내로 작성 |

✅ **실습 완료**: RDS 생성 화면에서 엔진과 배포 옵션을 확인했습니다.

## 6. 확인 문제

1. RDS를 써도 여전히 고객이 책임져야 하는 작업 두 가지는?
2. 다중 AZ DB 인스턴스의 Standby로 읽기 쿼리를 보낼 수 있나요? 읽기를 분산하려면 무엇을 써야 하나요?
3. Oracle에서 PostgreSQL로 옮기는 마이그레이션에서 특히 주의할 점은?

> [!NOTE] 정답 확인
>
> 1. 스키마·인덱스 설계와 SQL 성능, DB 사용자·보안 그룹 같은 접근 권한 관리
> 2. 보낼 수 없습니다. 읽기 복제본이나 다중 AZ DB 클러스터의 Reader를 사용합니다.
> 3. 이기종 마이그레이션이므로 자료형·함수·문법(PL/SQL과 PL/pgSQL) 차이를 변환하고, 이전 후 데이터 정합성을 검증해야 합니다.

## 💡 핵심 포인트 정리

🛠️
**RDS는 관리형 관계형 DB**
설치·패치·백업·장애 조치는 AWS가, 설계와 SQL은 우리가 맡습니다.

🐘
**이 수업의 엔진은 PostgreSQL**
분석 SQL과 JSON·GIS를 폭넓게 지원하고 프리 티어로 실습할 수 있습니다.

🏢🏢
**다중 AZ는 장애 대비**
Standby는 대기 전용, 읽기 분산은 읽기 복제본이나 DB 클러스터로 합니다.
