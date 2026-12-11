// 용어 사전 데이터
export interface Term {
    term: string
    definition: string
    category: string
    awsCategory?: string // 서비스 범주
    weeks?: string[] // 다루는 주차-차시 (예: ['7-1'])
}

// 가이드북 용어 (클라우드데이터베이스)
export const labTerms: Term[] = [
    {
        term: 'ACID',
        definition: '트랜잭션이 지켜야 할 원자성(Atomicity)·일관성(Consistency)·격리성(Isolation)·지속성(Durability) 네 가지 성질입니다.',
        category: '트랜잭션',
        weeks: ['9-1']
    },
    {
        term: 'Amazon Aurora',
        definition: 'MySQL·PostgreSQL과 호환되는 AWS의 클라우드 네이티브 관계형 DB입니다. 여러 가용 영역에 복제되는 공유 스토리지를 씁니다.',
        category: 'AWS 서비스',
        weeks: ['1-3']
    },
    {
        term: 'Amazon CloudWatch',
        definition: 'AWS 리소스의 지표·로그를 수집하고 경보를 설정하는 모니터링 서비스입니다.',
        category: 'AWS 서비스',
        weeks: ['9-3']
    },
    {
        term: 'Amazon DynamoDB',
        definition: '서버를 관리할 필요 없이 한 자릿수 밀리초 응답을 제공하는 완전관리형 키-값·문서형 NoSQL DB입니다.',
        category: 'AWS 서비스',
        weeks: ['1-3', '13-1']
    },
    {
        term: 'Amazon RDS',
        definition: '관계형 DB의 설치·패치·백업·장애 조치를 AWS가 대신 관리해 주는 서비스입니다. PostgreSQL, MySQL, MariaDB, Oracle, SQL Server 등을 지원합니다.',
        category: 'AWS 서비스',
        weeks: ['2-1']
    },
    {
        term: 'B-tree 인덱스',
        definition: 'PostgreSQL의 기본 인덱스 유형입니다. 같음·범위 조건과 정렬에 두루 쓰입니다.',
        category: '성능',
        weeks: ['10-2']
    },
    {
        term: 'CRUD',
        definition: '데이터의 생성(Create)·조회(Read)·수정(Update)·삭제(Delete)를 묶어 부르는 말입니다.',
        category: 'SQL',
        weeks: ['6-2']
    },
    {
        term: 'CTE (Common Table Expression)',
        definition: 'WITH 절로 이름 붙인 임시 결과 집합입니다. 복잡한 질의를 단계별로 나누어 읽기 쉽게 만듭니다.',
        category: 'SQL',
        weeks: ['7-1']
    },
    {
        term: 'DDL',
        definition: 'CREATE·ALTER·DROP처럼 테이블 구조를 정의하는 SQL입니다(Data Definition Language).',
        category: 'SQL',
        weeks: ['6-1']
    },
    {
        term: 'DML',
        definition: 'INSERT·UPDATE·DELETE·SELECT처럼 데이터를 다루는 SQL입니다(Data Manipulation Language).',
        category: 'SQL',
        weeks: ['6-2']
    },
    {
        term: 'ERD (Entity Relationship Diagram)',
        definition: '엔티티·속성·관계를 그림으로 나타낸 데이터 모델 도식입니다.',
        category: '설계',
        weeks: ['12-2']
    },
    {
        term: 'EXPLAIN',
        definition: 'PostgreSQL이 질의를 어떤 방식(스캔·조인 방법)으로 실행할지 보여 주는 명령입니다. ANALYZE를 붙이면 실제 실행 시간도 표시합니다.',
        category: '성능',
        weeks: ['10-2']
    },
    {
        term: 'GSI (Global Secondary Index)',
        definition: 'DynamoDB에서 기본 키와 다른 파티션 키·정렬 키로 조회할 수 있게 해 주는 보조 인덱스입니다.',
        category: 'NoSQL',
        weeks: ['13-3']
    },
    {
        term: 'INFORMATION_SCHEMA',
        definition: '테이블·컬럼·제약 조건 같은 메타데이터를 SQL 표준 형식으로 보여 주는 시스템 스키마입니다.',
        category: 'SQL',
        weeks: ['6-3']
    },
    {
        term: 'JOIN',
        definition: '두 개 이상의 테이블을 공통 컬럼으로 연결해 하나의 결과로 만드는 연산입니다.',
        category: 'SQL',
        weeks: ['5-1']
    },
    {
        term: 'NULL',
        definition: '값이 없거나 알 수 없음을 뜻하는 표시입니다. 0이나 빈 문자열과 다르며, 비교는 IS NULL로 합니다.',
        category: 'SQL',
        weeks: ['3-3']
    },
    {
        term: 'NoSQL',
        definition: '관계형 모델이 아닌 키-값·문서·와이드 컬럼·그래프 모델로 데이터를 저장하는 DB를 통칭합니다(Not only SQL).',
        category: 'NoSQL',
        weeks: ['13-1']
    },
    {
        term: 'OLAP',
        definition: '대량 데이터를 다차원으로 집계·분석하는 처리 방식입니다(Online Analytical Processing).',
        category: '분석',
        weeks: ['7-1']
    },
    {
        term: 'OLTP',
        definition: '주문·결제처럼 짧은 트랜잭션을 빠르게 처리하는 방식입니다(Online Transaction Processing).',
        category: '분석',
        weeks: ['7-1']
    },
    {
        term: 'Pivot',
        definition: '행 값을 열로 바꾸어 표 모양을 재구성하는 작업입니다. 반대는 Unpivot입니다.',
        category: '분석',
        weeks: ['5-3', '7-3']
    },
    {
        term: 'RAID',
        definition: '여러 디스크를 묶어 성능이나 안정성을 높이는 디스크 배열 방식입니다(Redundant Array of Independent Disks).',
        category: '인프라',
        weeks: ['10-3']
    },
    {
        term: 'dvdrental',
        definition: 'DVD 대여점 업무를 담은 PostgreSQL 학습용 샘플 DB입니다. customer, film, rental, payment 등 15개 테이블로 구성됩니다.',
        category: '실습 환경',
        weeks: ['2-2', '2-3']
    },
    {
        term: 'pgAdmin 4',
        definition: 'PostgreSQL을 관리하고 SQL을 실행하는 GUI 클라이언트 도구입니다.',
        category: '실습 환경',
        weeks: ['2-2']
    },
    {
        term: 'pg_dump',
        definition: 'PostgreSQL DB를 SQL 스크립트나 아카이브 파일로 내보내는 백업 도구입니다. pg_restore 또는 psql로 복원합니다.',
        category: '운영',
        weeks: ['2-2', '9-2']
    },
    {
        term: '교착 상태 (Deadlock)',
        definition: '두 트랜잭션이 서로 상대가 가진 잠금을 기다리며 멈춘 상태입니다. PostgreSQL은 감지 후 한쪽을 취소합니다.',
        category: '트랜잭션',
        weeks: ['9-1']
    },
    {
        term: '기본 키 (Primary Key)',
        definition: '테이블의 각 행을 유일하게 식별하는 컬럼(또는 컬럼 조합)입니다. NULL을 허용하지 않습니다.',
        category: '설계',
        weeks: ['6-1', '12-3']
    },
    {
        term: '다중 AZ 배포 (Multi-AZ)',
        definition: 'RDS가 다른 가용 영역에 대기(Standby) 인스턴스나 읽기 가능한 복제본을 두어 장애 시 자동으로 전환하는 배포 방식입니다.',
        category: 'AWS 서비스',
        weeks: ['2-1']
    },
    {
        term: '데이터 레이크 (Data Lake)',
        definition: '정형·반정형·비정형 데이터를 원래 형태 그대로 대량 저장하는 저장소입니다. AWS에서는 주로 S3에 만듭니다.',
        category: '데이터 아키텍처',
        weeks: ['14-1']
    },
    {
        term: '데이터 웨어하우스 (Data Warehouse)',
        definition: '분석과 의사 결정을 위해 정제·통합한 데이터를 주제별로 저장하는 DB입니다. AWS에서는 Amazon Redshift가 대표적입니다.',
        category: '데이터 아키텍처',
        weeks: ['14-1']
    },
    {
        term: '뷰 (View)',
        definition: '질의 결과를 가상 테이블처럼 저장해 두는 객체입니다. 데이터를 따로 저장하지 않고 원본 테이블을 참조합니다.',
        category: 'SQL',
        weeks: ['5-3']
    },
    {
        term: '서브쿼리 (Subquery)',
        definition: '다른 SQL 문 안에 들어 있는 SELECT 문입니다. WHERE·FROM·SELECT 절에 쓸 수 있습니다.',
        category: 'SQL',
        weeks: ['4-2']
    },
    {
        term: '스냅샷 (RDS Snapshot)',
        definition: 'RDS DB 인스턴스의 스토리지 볼륨 전체를 특정 시점 그대로 저장한 백업입니다. 새 인스턴스로 복원할 수 있습니다.',
        category: '운영',
        weeks: ['9-2']
    },
    {
        term: '엔티티 (Entity)',
        definition: '데이터로 관리해야 할 대상(사람·사물·사건)입니다. ERD에서 사각형으로 표현합니다.',
        category: '설계',
        weeks: ['11-1', '12-2']
    },
    {
        term: '외래 키 (Foreign Key)',
        definition: '다른 테이블의 기본 키를 참조하는 컬럼입니다. 참조 무결성을 보장합니다.',
        category: '설계',
        weeks: ['6-1', '12-3']
    },
    {
        term: '윈도우 함수 (Window Function)',
        definition: '행을 그룹으로 합치지 않고 OVER 절로 정한 범위 안에서 순위·누적·이동 계산을 하는 함수입니다.',
        category: 'SQL',
        weeks: ['7-2']
    },
    {
        term: '저장 프로시저 (Stored Procedure)',
        definition: '여러 SQL 문을 묶어 DB에 저장해 두고 CALL로 실행하는 객체입니다.',
        category: 'SQL',
        weeks: ['4-3']
    },
    {
        term: '정규화 (Normalization)',
        definition: '중복과 이상 현상을 줄이기 위해 함수 종속을 기준으로 테이블을 분해하는 과정입니다.',
        category: '설계',
        weeks: ['11-2']
    },
    {
        term: '집계 함수 (Aggregate Function)',
        definition: 'COUNT·SUM·AVG·MIN·MAX처럼 여러 행을 하나의 값으로 요약하는 함수입니다.',
        category: 'SQL',
        weeks: ['3-3']
    },
    {
        term: '집합 연산 (Set Operation)',
        definition: 'UNION·INTERSECT·EXCEPT처럼 두 질의 결과를 합집합·교집합·차집합으로 결합하는 연산입니다.',
        category: 'SQL',
        weeks: ['5-2']
    },
    {
        term: '컨테이너 (Container)',
        definition: '애플리케이션과 실행 환경을 함께 묶어 어디서나 같은 방식으로 실행하게 하는 격리 단위입니다. 도커가 대표적입니다.',
        category: '데이터 아키텍처',
        weeks: ['14-3']
    },
    {
        term: '트랜잭션 (Transaction)',
        definition: '하나의 논리적 작업 단위로 처리되는 SQL 묶음입니다. 모두 반영(COMMIT)되거나 모두 취소(ROLLBACK)됩니다.',
        category: '트랜잭션',
        weeks: ['9-1']
    },
    {
        term: '파티션 키 (Partition Key)',
        definition: 'DynamoDB에서 항목이 저장될 파티션을 정하는 기본 키 속성입니다. 정렬 키와 함께 복합 기본 키를 이룰 수 있습니다.',
        category: 'NoSQL',
        weeks: ['13-1', '13-2']
    },
]
