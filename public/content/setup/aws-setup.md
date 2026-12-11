---
title: '환경 설정'
week: 1
session: 1
awsServices: []
learningObjectives: []
---

> [!TIP]
> 이 과목의 실습은 **AWS 서울 리전(ap-northeast-2)**의 **Amazon RDS for PostgreSQL**과 **Amazon DynamoDB**에서 진행합니다. 아래 순서대로 계정, 실습 도구, 비용 관리 방법을 준비해 두세요.

## 1. 계정 준비

1. 수업에서 안내한 AWS 계정(개인 계정 또는 배정된 실습 계정)으로 [AWS Management Console](https://console.aws.amazon.com/)에 로그인합니다.
2. 콘솔 오른쪽 위 리전 선택기에서 **아시아 태평양(서울) ap-northeast-2**를 선택합니다.
3. 개인 계정이라면 루트 사용자에 **MFA(Multi-Factor Authentication, 다단계 인증)**를 설정하고, 실습은 IAM 사용자로 합니다.

> [!NOTE] 확인 기준
>
> 콘솔 오른쪽 위에 **서울**이 표시되고, 상단 검색창에서 `RDS`를 검색했을 때 Amazon RDS 콘솔이 열리면 준비가 끝난 것입니다.

## 2. 실습 도구

| 도구 | 접속·설치 | 쓰는 차시 |
|---|---|---|
| AWS Management Console | [console.aws.amazon.com](https://console.aws.amazon.com/) | 전 차시 |
| pgAdmin 4 | [pgadmin.org/download](https://www.pgadmin.org/download/) 에서 OS에 맞게 설치 | 2주차~12주차 SQL 실습 |
| AWS CloudShell | 콘솔 상단 `>_` 아이콘 | 9주차 백업, 13주차 DynamoDB |
| Google Colab | [colab.research.google.com](https://colab.research.google.com/) | 7주차 시각화, 9주차 트랜잭션·모니터링 |
| 로컬 PostgreSQL(선택) | [postgresql.org/download](https://www.postgresql.org/download/) | AWS를 쓸 수 없을 때 대체 환경 |

> [!IMPORTANT] 실습 데이터베이스
>
> 2-2 차시에서 RDS PostgreSQL에 **dvdrental** 샘플 데이터베이스를 복원합니다. 3주차부터 7주차까지 모든 SQL 실습이 이 데이터베이스를 사용하므로, 인스턴스를 지우지 말고 **중지**해 두었다가 수업 시간에 다시 시작합니다.

## 3. 비용 관리

1. RDS 인스턴스를 만들 때는 **프리 티어** 템플릿(또는 `db.t3.micro`·`db.t4g.micro`)과 **단일 AZ**를 선택합니다. 다중 AZ와 프로비저닝된 IOPS는 비용이 크게 늘어납니다.
2. 수업이 끝나면 **RDS 콘솔 → 데이터베이스 → 인스턴스 선택 → 작업 → 일시적으로 중지**를 선택합니다.
3. 결제 대시보드(**Billing and Cost Management**)에서 이번 달 사용 금액을 주 1회 확인합니다.

> [!WARNING] 중지한 인스턴스는 7일 뒤 자동으로 다시 시작됩니다
>
> RDS는 중지한 DB 인스턴스를 최대 7일까지만 중지 상태로 유지하고, 이후 자동으로 시작합니다. 다음 수업까지 7일이 넘으면 수업 직후 다시 중지하거나, 학기가 끝난 뒤에는 삭제합니다. 스토리지와 백업 보관 요금은 중지 중에도 발생할 수 있습니다.

## 4. 리소스 삭제 (학기 종료 시)

| 리소스 | 삭제 위치 | 참고 |
|---|---|---|
| RDS DB 인스턴스 | **RDS 콘솔 → 데이터베이스 → 작업 → 삭제** | 최종 스냅샷 생성 여부를 선택하고, 자동 백업 보존 해제를 확인 |
| RDS 수동 스냅샷 | **RDS 콘솔 → 스냅샷** | 9-2 차시에서 만든 스냅샷 |
| DynamoDB 테이블 | **DynamoDB 콘솔 → 테이블 → 삭제** | 13주차 실습 테이블 |
| S3 버킷·EC2 인스턴스 | 각 콘솔 | 1-2 차시 실습 리소스 |
| CloudWatch 경보 | **CloudWatch 콘솔 → 경보** | 9-3 차시 경보 |

> [!NOTE] 키와 비밀번호 관리
>
> DB 마스터 비밀번호와 액세스 키는 코드, 화면 캡처, 과제 제출물에 넣지 않습니다. 코랩에서는 **보안 비밀**(🔑 아이콘)에 `AWS_ACCESS_KEY`, `AWS_SECRET_KEY`, `AWS_SESSION_TOKEN`, `DB_PASSWORD`를 저장해 불러옵니다.
