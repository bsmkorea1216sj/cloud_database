---
title: '중간고사'
week: 8
session: 1
awsServices: []
learningObjectives:
  - 1~7주차 학습 내용을 종합해 문제를 풀 수 있습니다.
---

> [!IMPORTANT]
> 시험 일시·장소·방식은 LMS 공지를 따릅니다.

## 시험 범위

| 주차 | 범위 | 복습 포인트 |
|---|---|---|
| 1주차 | 클라우드 컴퓨팅, EC2·S3, AWS 데이터베이스 서비스 | 온프레미스와 클라우드의 차이, 용도별 DB 유형과 AWS 서비스 |
| 2주차 | Amazon RDS 개요, RDS PostgreSQL 설치, dvdrental | 다중 AZ 인스턴스와 다중 AZ 클러스터, pgAdmin 연결 정보 |
| 3주차 | SELECT, 데이터 전처리, 집계 함수와 NULL | SELECT 실행 순서, 문자열·날짜 함수, COUNT(*)와 COUNT(컬럼) |
| 4주차 | 자료형과 변환, 서브쿼리, 프로시저와 함수 | CAST·`::`, EXISTS, 프로시저와 함수의 차이 |
| 5주차 | JOIN, 집합 연산, 뷰·Pivot | INNER·OUTER JOIN 결과 차이, UNION과 UNION ALL |
| 6주차 | 테이블 생성·변경, CRUD, INFORMATION_SCHEMA | 제약 조건, DELETE와 TRUNCATE, 메타데이터 조회 |
| 7주차 | OLTP·OLAP와 CTE, 윈도우 함수, 시계열 분석 | PARTITION BY, RANK와 DENSE_RANK, LAG, 이동평균 |

## 복습 체크리스트

- [ ] SELECT 문의 논리적 실행 순서(FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY)를 말할 수 있다
- [ ] NULL이 집계 함수에서 어떻게 처리되는지 설명할 수 있다
- [ ] 같은 질문을 서브쿼리와 JOIN으로 각각 작성할 수 있다
- [ ] 윈도우 함수와 GROUP BY 집계의 결과 행 수 차이를 설명할 수 있다
- [ ] RDS의 다중 AZ 배포 유형 두 가지를 비교할 수 있다
