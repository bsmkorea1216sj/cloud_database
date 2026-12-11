// 실습 계획서 기반 커리큘럼 데이터

export type SessionType = 'theory' | 'lab' | 'demo' | 'none';

export interface Session {
  session: number;
  type: SessionType;
  title: string;
  hasContent: boolean;
  markdownPath?: string;
  description?: string;
  awsServices?: string[];
  learningObjectives?: string[]; // 차시별 학습 목표
  standalonePath?: string; // 주차 메뉴 대신 별도 주소로 제공 (예: '/ICT')
}

export interface WeekCurriculum {
  week: number;
  title: string;
  description: string;
  sessions: Session[];
  prerequisites?: string[];
  estimatedTime?: string;
  difficulty?: 'beginner' | 'intermediate' | 'advanced';
}

// 클라우드데이터베이스 15주 커리큘럼 (교안 기준: (G)CD 학습자_강의자료)
export const curriculum: WeekCurriculum[] = [
  {
    week: 1,
    title: '클라우드 환경과 데이터베이스',
    description: '온프레미스와 클라우드의 차이, AWS 핵심 서비스 EC2·S3, 용도별 AWS 데이터베이스 서비스를 살펴봅니다',
    sessions: [
      {
        session: 1,
        type: 'theory',
        title: '클라우드 컴퓨팅 이해',
        hasContent: false,
        markdownPath: '/content/week1/1-1-cloud-computing.md',
        description: 'IT 환경의 변화, 온프레미스와 클라우드의 차이, 클라우드의 이점과 주요 용어',
        awsServices: ['AWS'],
        learningObjectives: [
          '온프레미스 환경과 클라우드 환경의 차이를 설명할 수 있습니다.',
          '클라우드 컴퓨팅의 이점을 말할 수 있습니다.',
          '리전·가용 영역 등 클라우드 주요 용어를 이해합니다.',
        ],
      },
      {
        session: 2,
        type: 'lab',
        title: 'Amazon EC2와 S3',
        hasContent: false,
        markdownPath: '/content/week1/1-2-ec2-s3.md',
        description: '가상 서버 EC2와 객체 스토리지 S3의 개념과 기초 실습',
        awsServices: ['Amazon EC2', 'Amazon S3'],
        learningObjectives: [
          'EC2의 정의와 주요 특징을 설명할 수 있습니다.',
          'S3 버킷과 객체의 개념을 이해합니다.',
          '콘솔에서 EC2 인스턴스와 S3 버킷을 만들고 정리할 수 있습니다.',
        ],
      },
      {
        session: 3,
        type: 'theory',
        title: 'AWS 데이터베이스 서비스',
        hasContent: false,
        markdownPath: '/content/week1/1-3-aws-database-services.md',
        description: '관계형·키-값·문서·인메모리·그래프·시계열·원장·검색·벡터 DB와 AWS 서비스',
        awsServices: ['Amazon RDS', 'Amazon Aurora', 'Amazon DynamoDB', 'Amazon ElastiCache', 'Amazon DocumentDB', 'Amazon Neptune'],
        learningObjectives: [
          'AWS의 다양한 데이터베이스 서비스를 설명할 수 있습니다.',
          '사용 목적에 맞는 데이터베이스 서비스를 선택할 수 있습니다.',
          '데이터베이스 유형별 대표 AWS 서비스를 짝지을 수 있습니다.',
        ],
      },
    ],
    prerequisites: ['없음'],
    estimatedTime: '150분',
    difficulty: 'beginner',
  },
  {
    week: 2,
    title: 'Amazon RDS와 실습 환경',
    description: 'Amazon RDS의 특징을 이해하고 RDS PostgreSQL과 실습용 dvdrental 데이터베이스를 준비합니다',
    sessions: [
      {
        session: 1,
        type: 'theory',
        title: 'Amazon RDS 개요',
        hasContent: false,
        markdownPath: '/content/week2/2-1-rds-overview.md',
        description: 'RDS 지원 엔진과 특장점, Multi-AZ 배포 유형, 데이터베이스 마이그레이션',
        awsServices: ['Amazon RDS'],
        learningObjectives: [
          'RDS에서 지원하는 데이터베이스 엔진과 특장점을 설명할 수 있습니다.',
          '다중 AZ DB 인스턴스와 다중 AZ DB 클러스터를 구분할 수 있습니다.',
          '데이터베이스 마이그레이션의 의미를 이해합니다.',
        ],
      },
      {
        session: 2,
        type: 'lab',
        title: 'RDS PostgreSQL 설치와 dvdrental 복원',
        hasContent: false,
        markdownPath: '/content/week2/2-2-rds-postgresql-setup.md',
        description: 'RDS PostgreSQL 인스턴스 생성, pgAdmin 4 연결, 실습 DB 복원',
        awsServices: ['Amazon RDS for PostgreSQL'],
        learningObjectives: [
          'RDS PostgreSQL 인스턴스를 만들 수 있습니다.',
          'pgAdmin 4로 RDS PostgreSQL에 연결할 수 있습니다.',
          '실습용 dvdrental 데이터베이스를 복원할 수 있습니다.',
        ],
      },
      {
        session: 3,
        type: 'lab',
        title: '실습 데이터베이스 살펴보기',
        hasContent: false,
        markdownPath: '/content/week2/2-3-dvdrental-explore.md',
        description: 'dvdrental DB의 테이블 구조와 관계를 pgAdmin 4와 SQL로 탐색',
        awsServices: ['Amazon RDS for PostgreSQL'],
        learningObjectives: [
          'dvdrental DB의 주요 테이블과 역할을 설명할 수 있습니다.',
          'pgAdmin 4로 테이블·컬럼·관계를 탐색할 수 있습니다.',
          'SQL로 데이터 건수와 샘플 데이터를 확인할 수 있습니다.',
        ],
      },
    ],
    prerequisites: ['Week 1-1 완료'],
    estimatedTime: '150분',
    difficulty: 'beginner',
  },
  {
    week: 3,
    title: 'SQL 기초',
    description: 'SELECT 기본 구문, 데이터 전처리 함수, 집계 함수와 NULL을 익힙니다',
    sessions: [
      {
        session: 1,
        type: 'lab',
        title: 'SQL 기본: SELECT',
        hasContent: false,
        markdownPath: '/content/week3/3-1-sql-select.md',
        description: 'SELECT의 실행 순서, 열 선택·별칭·정렬·조건·중복 제거',
        awsServices: ['Amazon RDS for PostgreSQL'],
        learningObjectives: [
          'SELECT 문의 논리적 실행 순서를 설명할 수 있습니다.',
          'WHERE, ORDER BY, LIMIT으로 원하는 데이터를 조회할 수 있습니다.',
          '별칭(AS)과 DISTINCT를 활용할 수 있습니다.',
        ],
      },
      {
        session: 2,
        type: 'lab',
        title: '데이터 전처리',
        hasContent: false,
        markdownPath: '/content/week3/3-2-data-preprocessing.md',
        description: '문자형·숫자형·날짜형·NULL 값의 전처리 함수',
        awsServices: ['Amazon RDS for PostgreSQL'],
        learningObjectives: [
          'split_part, substring 등 문자열 함수로 값을 가공할 수 있습니다.',
          '숫자와 날짜 함수로 값을 변환할 수 있습니다.',
          'COALESCE 등으로 NULL 값을 처리할 수 있습니다.',
        ],
      },
      {
        session: 3,
        type: 'lab',
        title: '집계 함수와 NULL',
        hasContent: false,
        markdownPath: '/content/week3/3-3-aggregate-null.md',
        description: 'COUNT·SUM·AVG·MIN·MAX, GROUP BY·HAVING, NULL의 특성',
        awsServices: ['Amazon RDS for PostgreSQL'],
        learningObjectives: [
          '주요 집계 함수의 정의와 활용법을 설명할 수 있습니다.',
          'GROUP BY와 HAVING으로 그룹별 집계를 할 수 있습니다.',
          'NULL이 생기는 이유와 집계 시 동작을 이해합니다.',
        ],
      },
    ],
    prerequisites: ['Week 1-2 완료'],
    estimatedTime: '150분',
    difficulty: 'beginner',
  },
  {
    week: 4,
    title: 'SQL 활용',
    description: '자료형과 형 변환, 서브쿼리, 저장 프로시저와 함수를 익힙니다',
    sessions: [
      {
        session: 1,
        type: 'lab',
        title: '데이터 자료형과 변환',
        hasContent: false,
        markdownPath: '/content/week4/4-1-data-types.md',
        description: 'PostgreSQL 자료형, pg_column_size()로 크기 확인, 형 변환',
        awsServices: ['Amazon RDS for PostgreSQL'],
        learningObjectives: [
          'PostgreSQL의 주요 자료형을 설명할 수 있습니다.',
          'pg_column_size()로 자료형별 크기를 확인할 수 있습니다.',
          'CAST와 ::로 자료형을 변환할 수 있습니다.',
        ],
      },
      {
        session: 2,
        type: 'lab',
        title: '서브쿼리와 중첩 서브쿼리',
        hasContent: false,
        markdownPath: '/content/week4/4-2-subquery.md',
        description: 'WHERE·SELECT·FROM 절 서브쿼리, EXISTS, 서브쿼리와 JOIN 비교',
        awsServices: ['Amazon RDS for PostgreSQL'],
        learningObjectives: [
          '서브쿼리의 정의와 위치별 쓰임을 설명할 수 있습니다.',
          '중첩 서브쿼리와 EXISTS로 질의를 작성할 수 있습니다.',
          '서브쿼리와 JOIN의 차이를 비교할 수 있습니다.',
        ],
      },
      {
        session: 3,
        type: 'lab',
        title: '프로시저와 함수',
        hasContent: false,
        markdownPath: '/content/week4/4-3-procedure-function.md',
        description: '저장 프로시저 작성과 호출, 사용자 정의 함수',
        awsServices: ['Amazon RDS for PostgreSQL'],
        learningObjectives: [
          '저장 프로시저를 문법에 맞게 작성하고 호출할 수 있습니다.',
          '함수의 활용 목적을 설명할 수 있습니다.',
          '목적에 맞는 사용자 정의 함수를 만들 수 있습니다.',
        ],
      },
    ],
    prerequisites: ['Week 1-3 완료'],
    estimatedTime: '150분',
    difficulty: 'intermediate',
  },
  {
    week: 5,
    title: 'SQL 중급 1',
    description: 'JOIN, 집합 연산, 뷰와 Pivot·Unpivot으로 테이블을 확장하고 결합합니다',
    sessions: [
      {
        session: 1,
        type: 'lab',
        title: '테이블의 확장: JOIN',
        hasContent: false,
        markdownPath: '/content/week5/5-1-join.md',
        description: 'INNER·OUTER·CROSS JOIN과 벤 다이어그램으로 본 JOIN',
        awsServices: ['Amazon RDS for PostgreSQL'],
        learningObjectives: [
          'JOIN의 종류와 특징을 설명할 수 있습니다.',
          'dvdrental 테이블을 JOIN 종류별로 결합하고 결과를 비교할 수 있습니다.',
          '여러 테이블을 연결한 조회 SQL을 작성할 수 있습니다.',
        ],
      },
      {
        session: 2,
        type: 'lab',
        title: '집합 연산',
        hasContent: false,
        markdownPath: '/content/week5/5-2-set-operations.md',
        description: 'UNION·UNION ALL·INTERSECT·EXCEPT',
        awsServices: ['Amazon RDS for PostgreSQL'],
        learningObjectives: [
          '집합 연산의 종류와 특징을 설명할 수 있습니다.',
          'UNION과 UNION ALL의 차이를 결과로 확인할 수 있습니다.',
          'INTERSECT와 EXCEPT로 공통·차이 데이터를 구할 수 있습니다.',
        ],
      },
      {
        session: 3,
        type: 'lab',
        title: '뷰와 Pivot·Unpivot',
        hasContent: false,
        markdownPath: '/content/week5/5-3-view-pivot.md',
        description: '뷰의 목적·생성·수정, Pivot과 Unpivot',
        awsServices: ['Amazon RDS for PostgreSQL'],
        learningObjectives: [
          '뷰의 정의와 사용 목적을 설명할 수 있습니다.',
          '뷰를 만들고 수정할 수 있습니다.',
          'Pivot과 Unpivot으로 데이터 모양을 바꿀 수 있습니다.',
        ],
      },
    ],
    prerequisites: ['Week 1-4 완료'],
    estimatedTime: '150분',
    difficulty: 'intermediate',
  },
  {
    week: 6,
    title: 'SQL 중급 2',
    description: '테이블 생성·변경, CRUD, 메타데이터(INFORMATION_SCHEMA·pg_catalog)를 다룹니다',
    sessions: [
      {
        session: 1,
        type: 'lab',
        title: '테이블 생성과 변경',
        hasContent: false,
        markdownPath: '/content/week6/6-1-table-handling.md',
        description: '연습용 테이블 복사, 테이블 옵션과 제약 조건, ALTER',
        awsServices: ['Amazon RDS for PostgreSQL'],
        learningObjectives: [
          '연습용으로 테이블을 복사할 수 있습니다.',
          '테이블 옵션과 제약 조건을 이해하고 테이블을 만들 수 있습니다.',
          'ALTER TABLE로 테이블 구조를 바꿀 수 있습니다.',
        ],
      },
      {
        session: 2,
        type: 'lab',
        title: 'CRUD',
        hasContent: false,
        markdownPath: '/content/week6/6-2-crud.md',
        description: 'INSERT·UPDATE·DELETE와 TRUNCATE, 변경·삭제 시 주의점',
        awsServices: ['Amazon RDS for PostgreSQL'],
        learningObjectives: [
          'INSERT, UPDATE, DELETE 문법을 설명할 수 있습니다.',
          '데이터 변경·삭제 시 주의할 점을 말할 수 있습니다.',
          'DELETE와 TRUNCATE의 차이를 실습으로 확인할 수 있습니다.',
        ],
      },
      {
        session: 3,
        type: 'lab',
        title: 'INFORMATION_SCHEMA와 pg_catalog',
        hasContent: false,
        markdownPath: '/content/week6/6-3-information-schema.md',
        description: '메타데이터 조회로 테이블·컬럼·제약 조건·크기 분석',
        awsServices: ['Amazon RDS for PostgreSQL'],
        learningObjectives: [
          'INFORMATION_SCHEMA의 정의와 역할을 설명할 수 있습니다.',
          '메타데이터로 dvdrental의 테이블·컬럼 정보를 조회할 수 있습니다.',
          'pg_catalog로 데이터베이스를 분석할 수 있습니다.',
        ],
      },
    ],
    prerequisites: ['Week 1-5 완료'],
    estimatedTime: '150분',
    difficulty: 'intermediate',
  },
  {
    week: 7,
    title: '데이터 분석 SQL',
    description: 'OLTP와 OLAP, CTE, 윈도우 함수, Pivot과 시계열 분석으로 분석용 SQL을 작성합니다',
    sessions: [
      {
        session: 1,
        type: 'lab',
        title: 'OLTP·OLAP와 CTE',
        hasContent: false,
        markdownPath: '/content/week7/7-1-oltp-olap-cte.md',
        description: 'OLTP와 OLAP의 특징, WITH 절(CTE)과 재귀 CTE',
        awsServices: ['Amazon RDS for PostgreSQL'],
        learningObjectives: [
          'OLTP와 OLAP의 특징을 구분할 수 있습니다.',
          'CTE로 복잡한 질의를 단계별로 작성할 수 있습니다.',
          '재귀 CTE의 동작을 이해합니다.',
        ],
      },
      {
        session: 2,
        type: 'lab',
        title: '윈도우 함수',
        hasContent: false,
        markdownPath: '/content/week7/7-2-window-functions.md',
        description: 'OVER·PARTITION BY, 순위·누적·이동 집계, LAG·LEAD',
        awsServices: ['Amazon RDS for PostgreSQL'],
        learningObjectives: [
          '윈도우 함수와 일반 집계 함수의 차이를 설명할 수 있습니다.',
          '순위 함수와 누적 합계를 계산할 수 있습니다.',
          'LAG·LEAD로 이전·다음 행과 비교할 수 있습니다.',
        ],
      },
      {
        session: 3,
        type: 'lab',
        title: 'Pivot과 시계열 분석',
        hasContent: false,
        markdownPath: '/content/week7/7-3-pivot-timeseries.md',
        description: 'CASE·UNION을 응용한 행·열 전환, 이동평균과 전월 대비 성장률',
        awsServices: ['Amazon RDS for PostgreSQL'],
        learningObjectives: [
          'CASE와 UNION으로 Pivot·Unpivot을 할 수 있습니다.',
          '시계열 분석용 데이터 세트를 만들 수 있습니다.',
          '이동평균과 전월 대비 성장률을 계산하고 시각화할 수 있습니다.',
        ],
      },
    ],
    prerequisites: ['Week 1-6 완료'],
    estimatedTime: '150분',
    difficulty: 'intermediate',
  },
  {
    week: 8,
    title: '중간고사',
    description: '1~7주차 범위 중간고사',
    sessions: [
      { session: 1, type: 'none', title: '중간고사', hasContent: true, markdownPath: '/content/week8/8-exam.md' },
    ],
    prerequisites: ['Week 1-7 완료'],
    estimatedTime: '150분',
    difficulty: 'intermediate',
  },
  {
    week: 9,
    title: '트랜잭션과 RDS 운영',
    description: '트랜잭션과 내장·동적 SQL, 백업과 복원, CloudWatch 모니터링으로 운영 기술을 익힙니다',
    sessions: [
      {
        session: 1,
        type: 'lab',
        title: '트랜잭션과 내장·동적 SQL',
        hasContent: false,
        markdownPath: '/content/week9/9-1-transaction.md',
        description: 'ACID, COMMIT·ROLLBACK, 교착 상태, Python에서 내장 SQL과 동적 SQL 비교',
        awsServices: ['Amazon RDS for PostgreSQL'],
        learningObjectives: [
          '트랜잭션의 의미와 ACID 원칙을 설명할 수 있습니다.',
          'COMMIT·ROLLBACK과 교착 상태를 실습으로 확인할 수 있습니다.',
          '내장 SQL과 동적 SQL의 차이와 사용 사례를 설명할 수 있습니다.',
        ],
      },
      {
        session: 2,
        type: 'lab',
        title: '백업과 복원',
        hasContent: false,
        markdownPath: '/content/week9/9-2-backup-restore.md',
        description: 'SQL Dump(pg_dump) 백업·복원, RDS 스냅샷 생성과 복원',
        awsServices: ['Amazon RDS'],
        learningObjectives: [
          '백업과 복원의 중요성을 설명할 수 있습니다.',
          'pg_dump로 데이터베이스를 백업하고 복원할 수 있습니다.',
          'RDS 스냅샷을 만들고 새 인스턴스로 복원할 수 있습니다.',
        ],
      },
      {
        session: 3,
        type: 'lab',
        title: 'RDS 모니터링과 CloudWatch',
        hasContent: false,
        markdownPath: '/content/week9/9-3-rds-cloudwatch.md',
        description: '서버 4대 자원, RDS 주요 지표, CloudWatch 경보',
        awsServices: ['Amazon RDS', 'Amazon CloudWatch'],
        learningObjectives: [
          '모니터링이 필요한 이유를 설명할 수 있습니다.',
          'CPU·메모리·디스크·네트워크 지표의 의미를 이해합니다.',
          '쿼리 부하에 따른 RDS 지표 변화를 CloudWatch에서 확인할 수 있습니다.',
        ],
      },
    ],
    prerequisites: ['Week 1-8 완료'],
    estimatedTime: '150분',
    difficulty: 'intermediate',
  },
  {
    week: 10,
    title: '데이터베이스 내부 구조',
    description: 'PostgreSQL 아키텍처, 인덱스와 스캔 방식, 디스크 이중화(RAID)를 이해합니다',
    sessions: [
      {
        session: 1,
        type: 'theory',
        title: 'PostgreSQL 아키텍처',
        hasContent: false,
        markdownPath: '/content/week10/10-1-postgresql-architecture.md',
        description: '프로세스·메모리·저장 구조와 SQL 처리 5단계',
        awsServices: ['Amazon RDS for PostgreSQL'],
        learningObjectives: [
          'PostgreSQL의 구조와 구성 요소를 설명할 수 있습니다.',
          'SQL 처리 5단계(파싱~실행)를 설명할 수 있습니다.',
          '아키텍처 이해가 성능 운영에 주는 의미를 말할 수 있습니다.',
        ],
      },
      {
        session: 2,
        type: 'lab',
        title: '인덱스와 조인 스캔 방식',
        hasContent: false,
        markdownPath: '/content/week10/10-2-index-scan.md',
        description: 'B-tree·Hash·GiST·GIN·BRIN, Seq·Index·Bitmap·Index Only Scan, EXPLAIN',
        awsServices: ['Amazon RDS for PostgreSQL'],
        learningObjectives: [
          '인덱스의 정의와 유형을 설명할 수 있습니다.',
          'EXPLAIN으로 스캔 방식을 확인할 수 있습니다.',
          '인덱스 전후의 성능을 비교할 수 있습니다.',
        ],
      },
      {
        session: 3,
        type: 'theory',
        title: '디스크 이중화(RAID)',
        hasContent: false,
        markdownPath: '/content/week10/10-3-raid.md',
        description: 'RAID 0·1·3·5·6·1+0의 구조와 장단점, 클라우드 스토리지와의 연결',
        awsServices: ['Amazon EBS'],
        learningObjectives: [
          'RAID 레벨별 구조를 구분할 수 있습니다.',
          'RAID 레벨별 장단점을 비교할 수 있습니다.',
          '운영 환경에 맞는 RAID 레벨을 고를 수 있습니다.',
        ],
      },
    ],
    prerequisites: ['Week 1-9 완료'],
    estimatedTime: '150분',
    difficulty: 'advanced',
  },
  {
    week: 11,
    title: '데이터베이스 설계 1',
    description: '데이터 모델링 개요, 정규화, 실생활 데이터로 하는 설계 실습',
    sessions: [
      {
        session: 1,
        type: 'theory',
        title: '데이터베이스 설계 개요',
        hasContent: false,
        markdownPath: '/content/week11/11-1-db-design-overview.md',
        description: '데이터 모델의 세 요소, 개념적·논리적 모델, DB 구축 6단계',
        awsServices: [],
        learningObjectives: [
          '데이터 모델을 구성하는 세 가지 요소를 나열할 수 있습니다.',
          '개념적 데이터 모델과 논리적 데이터 모델을 구분할 수 있습니다.',
          'DB 구축 6단계와 단계별 핵심 업무를 말할 수 있습니다.',
        ],
      },
      {
        session: 2,
        type: 'lab',
        title: '정규화',
        hasContent: false,
        markdownPath: '/content/week11/11-2-normalization.md',
        description: '이상 현상, 함수 종속, 1NF~BCNF 분해 실습',
        awsServices: [],
        learningObjectives: [
          '정규화의 목적과 이상 현상을 설명할 수 있습니다.',
          '예제 데이터를 정규형 단계별로 분해할 수 있습니다.',
          '반정규화를 고려하는 경우를 말할 수 있습니다.',
        ],
      },
      {
        session: 3,
        type: 'lab',
        title: '데이터베이스 설계 실습',
        hasContent: false,
        markdownPath: '/content/week11/11-3-design-practice.md',
        description: '영수증·상담 양식에서 개체·속성·관계 도출',
        awsServices: [],
        learningObjectives: [
          '입력 양식과 영수증에서 개체를 찾아낼 수 있습니다.',
          '개체별 속성과 관계를 도출할 수 있습니다.',
          '도출 결과를 관계형 스키마로 정리할 수 있습니다.',
        ],
      },
    ],
    prerequisites: ['Week 1-10 완료'],
    estimatedTime: '150분',
    difficulty: 'intermediate',
  },
  {
    week: 12,
    title: '데이터베이스 설계 2',
    description: '시나리오 기반으로 요구사항 분석부터 개념적·논리적·물리적 모델링까지 진행합니다',
    sessions: [
      {
        session: 1,
        type: 'lab',
        title: '요구사항 분석',
        hasContent: false,
        markdownPath: '/content/week12/12-1-requirements-analysis.md',
        description: '설계 단계 개요, 비즈니스 요구사항과 주요 트랜잭션 파악',
        awsServices: [],
        learningObjectives: [
          '관계형 DB 설계 단계와 단계별 작업을 설명할 수 있습니다.',
          '시나리오에서 요구사항과 주요 트랜잭션을 도출할 수 있습니다.',
          '데이터 흐름과 시스템 범위를 정의할 수 있습니다.',
        ],
      },
      {
        session: 2,
        type: 'lab',
        title: '개념적 모델링',
        hasContent: false,
        markdownPath: '/content/week12/12-2-conceptual-modeling.md',
        description: '엔티티·속성 정의, ER 다이어그램, 트랜잭션 흐름 도식화',
        awsServices: [],
        learningObjectives: [
          '요구사항에서 주요 엔티티와 속성을 정의할 수 있습니다.',
          '엔티티 간 관계를 ER 다이어그램으로 표현할 수 있습니다.',
          '업무 흐름과 롤백 등 요구사항을 도식화할 수 있습니다.',
        ],
      },
      {
        session: 3,
        type: 'lab',
        title: '논리적·물리적 모델링',
        hasContent: false,
        markdownPath: '/content/week12/12-3-logical-physical-modeling.md',
        description: '릴레이션 스키마 변환, 키·정규화, 자료형·인덱스와 DDL 작성',
        awsServices: ['Amazon RDS for PostgreSQL'],
        learningObjectives: [
          '개념적 모델을 릴레이션 스키마로 바꿀 수 있습니다.',
          '물리적 모델링에서 자료형과 인덱스를 결정할 수 있습니다.',
          '설계 결과를 DDL로 만들어 RDS에 적용할 수 있습니다.',
        ],
      },
    ],
    prerequisites: ['Week 1-11 완료'],
    estimatedTime: '150분',
    difficulty: 'advanced',
  },
  {
    week: 13,
    title: 'NoSQL과 Amazon DynamoDB',
    description: 'NoSQL을 이해하고 DynamoDB로 서점 카탈로그 애플리케이션을 만듭니다',
    sessions: [
      {
        session: 1,
        type: 'lab',
        title: 'Amazon DynamoDB 학습과 구현',
        hasContent: false,
        markdownPath: '/content/week13/13-1-dynamodb-basics.md',
        description: 'NoSQL 개요와 종류, DynamoDB 테이블 생성, 항목 추가·검색·쿼리·삭제',
        awsServices: ['Amazon DynamoDB'],
        learningObjectives: [
          'NoSQL의 개념과 종류를 설명할 수 있습니다.',
          'DynamoDB 콘솔에서 테이블을 만들 수 있습니다.',
          '항목을 추가·조회·쿼리·삭제할 수 있습니다.',
        ],
      },
      {
        session: 2,
        type: 'lab',
        title: 'NoSQL 애플리케이션 빌드 1',
        hasContent: false,
        markdownPath: '/content/week13/13-2-dynamodb-app-1.md',
        description: '서점 카탈로그 요구사항에 맞춘 테이블 모델링, 데이터 삽입과 검색',
        awsServices: ['Amazon DynamoDB', 'AWS Cloud9'],
        learningObjectives: [
          '키-값 데이터 저장소를 사용할 수 있습니다.',
          '애플리케이션 요구사항에 맞게 DynamoDB 테이블을 모델링할 수 있습니다.',
          'SDK로 데이터를 삽입하고 검색할 수 있습니다.',
        ],
      },
      {
        session: 3,
        type: 'lab',
        title: 'NoSQL 애플리케이션 빌드 2',
        hasContent: false,
        markdownPath: '/content/week13/13-3-dynamodb-app-2.md',
        description: '보조 인덱스로 쿼리 패턴 추가, 항목 속성 업데이트, 리소스 정리',
        awsServices: ['Amazon DynamoDB'],
        learningObjectives: [
          '보조 인덱스로 새 쿼리 패턴을 지원할 수 있습니다.',
          'API로 기존 항목의 속성을 업데이트하고 삭제할 수 있습니다.',
          '실습 리소스를 정리할 수 있습니다.',
        ],
      },
    ],
    prerequisites: ['Week 1-12 완료'],
    estimatedTime: '150분',
    difficulty: 'intermediate',
  },
  {
    week: 14,
    title: '클라우드 데이터 아키텍처',
    description: '데이터 웨어하우스·데이터 레이크, 데이터 아키텍처, 컨테이너 기술을 이해합니다',
    sessions: [
      {
        session: 1,
        type: 'theory',
        title: '데이터 웨어하우스와 데이터 레이크',
        hasContent: false,
        markdownPath: '/content/week14/14-1-dw-vs-datalake.md',
        description: '데이터 웨어하우스와 데이터 레이크의 개념·비교, 데이터 레이크 구축 요소',
        awsServices: ['Amazon Redshift', 'Amazon S3', 'AWS Glue', 'Amazon Athena'],
        learningObjectives: [
          '데이터 웨어하우스와 데이터 레이크를 비교할 수 있습니다.',
          '데이터 레이크의 유형과 목적을 설명할 수 있습니다.',
          '데이터 레이크 구축 요소를 말할 수 있습니다.',
        ],
      },
      {
        session: 2,
        type: 'theory',
        title: '데이터 아키텍처',
        hasContent: false,
        markdownPath: '/content/week14/14-2-data-architecture.md',
        description: '람다·카파·IoT·데이터 메시 아키텍처, 클라우드 분석 플랫폼',
        awsServices: ['Amazon Kinesis', 'Amazon EMR', 'Amazon Redshift'],
        learningObjectives: [
          '다양한 데이터 아키텍처의 구조와 특징을 설명할 수 있습니다.',
          '람다 아키텍처와 카파 아키텍처를 비교할 수 있습니다.',
          '클라우드 기반 데이터 분석 플랫폼의 구성 요소를 설명할 수 있습니다.',
        ],
      },
      {
        session: 3,
        type: 'theory',
        title: '클라우드와 컨테이너 기술',
        hasContent: false,
        markdownPath: '/content/week14/14-3-containers.md',
        description: 'IaaS·PaaS·SaaS, 모놀리식과 마이크로서비스, 가상 머신과 도커, 쿠버네티스',
        awsServices: ['Amazon ECS', 'Amazon EKS'],
        learningObjectives: [
          '클라우드 서비스 모델의 차이를 설명할 수 있습니다.',
          '모놀리식과 마이크로서비스의 장단점을 비교할 수 있습니다.',
          '가상 머신과 도커를 비교하고 쿠버네티스의 역할을 설명할 수 있습니다.',
        ],
      },
    ],
    prerequisites: ['Week 1-13 완료'],
    estimatedTime: '150분',
    difficulty: 'advanced',
  },
  {
    week: 15,
    title: '기말고사',
    description: '전 범위 기말고사',
    sessions: [
      { session: 1, type: 'none', title: '기말고사', hasContent: true, markdownPath: '/content/week15/15-exam.md' },
    ],
    prerequisites: ['Week 1-14 완료'],
    estimatedTime: '150분',
    difficulty: 'intermediate',
  },
];

// 세션 타입별 아이콘 및 레이블
export const sessionTypeConfig = {
  theory: { icon: 'file', label: '이론', color: 'grey', emoji: '📄' },
  lab: { icon: 'settings', label: '실습', color: 'blue', emoji: '🔬' },
  demo: { icon: 'video-on', label: '데모', color: 'green', emoji: '🎥' },
  none: { icon: 'edit', label: '시험', color: 'red', emoji: '📝' },
} as const;

/** 주차 메뉴와 분리해 별도 주소로 제공하는 차시 (standalonePath 지정 시) */
export const standaloneSessions = curriculum.flatMap((w) =>
  w.sessions
    .filter((s) => s.standalonePath)
    .map((s) => ({ week: w.week, session: s, path: s.standalonePath as string })),
);

/** 주차 목록에 표시할 차시 (별도 주소 차시 제외) */
export const weekSessions = (w: WeekCurriculum): Session[] =>
  w.sessions.filter((s) => !s.standalonePath);
