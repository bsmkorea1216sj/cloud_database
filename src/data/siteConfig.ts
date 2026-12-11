// 사이트 기본 설정 - 과정명, 학기, 교수 정보 등을 여기서 수정하세요

export const siteConfig = {
    // 대학교명
    university: '한양대학교 ERICA',
    // 과정명
    courseName: '클라우드데이터베이스',
    // 학기 정보
    semester: '2026학년도 2학기',
    // 교수명
    professor: '김성진',
    // 영문 과정명 (홈 배지용)
    courseNameEn: 'Cloud Database · AWS',
    // 과정 설명
    courseDescription: 'AWS RDS PostgreSQL과 DynamoDB로 배우는 SQL·데이터베이스 설계·클라우드 데이터 아키텍처, 15주 실습 가이드북',

    // 학점·시수
    credits: '3학점 / 3시수',
    // 교과구분
    courseCategory: '전공선택',
    // 평가유형
    evaluationType: '상대평가',

    // 교과목개요
    courseOverview:
        '클라우드 환경과 AWS 데이터베이스 서비스를 이해하고, Amazon RDS for PostgreSQL에 실습용 dvdrental 데이터베이스를 구축해 SQL 기초부터 JOIN·서브쿼리·윈도우 함수·CTE 같은 분석용 SQL까지 단계적으로 익힌다. 트랜잭션·백업과 복원·CloudWatch 모니터링·인덱스 같은 운영 기술, 요구사항 분석부터 개념적·논리적·물리적 모델링까지의 데이터베이스 설계, Amazon DynamoDB를 이용한 NoSQL 애플리케이션 구현, 데이터 웨어하우스·데이터 레이크와 컨테이너 기반 데이터 아키텍처를 함께 다룬다.',

    // 수업목표
    courseObjectives: [
        '클라우드 컴퓨팅과 AWS 데이터베이스 서비스의 종류를 이해하고 목적에 맞는 서비스를 선택할 수 있다.',
        'Amazon RDS for PostgreSQL 인스턴스를 만들고 pgAdmin 4로 접속해 실습 데이터베이스를 구축할 수 있다.',
        'SELECT·JOIN·서브쿼리·집합 연산·CTE·윈도우 함수로 데이터를 조회하고 분석할 수 있다.',
        '트랜잭션, 백업과 복원, 인덱스, CloudWatch 모니터링 등 데이터베이스 운영 기술을 적용할 수 있다.',
        '요구사항을 분석해 정규화된 관계형 데이터베이스를 설계하고, DynamoDB로 NoSQL 애플리케이션을 구현할 수 있다.',
    ],

    // 홈 페이지 피처 아이콘
    homeFeatures: [
        { icon: '🐘', text: 'RDS PostgreSQL' },
        { icon: '🧮', text: 'SQL·분석 실습' },
        { icon: '🗂️', text: 'DB 설계·NoSQL' },
    ],
} as const;

// 조합된 문자열 헬퍼
export const siteTitle = `${siteConfig.university} ${siteConfig.courseName}`;
export const semesterInfo = `${siteConfig.semester} · ${siteConfig.professor} 교수`;
export const copyright = `© ${new Date().getFullYear()} ${siteTitle}`;
