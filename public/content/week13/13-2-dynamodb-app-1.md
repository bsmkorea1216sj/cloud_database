---
title: 'NoSQL 애플리케이션 빌드 1: 테이블 모델링과 데이터 입력'
week: 13
session: 2
awsServices:
  - Amazon DynamoDB
  - AWS CloudShell
learningObjectives:
  - 테이블·항목·속성·기본 키·PartiQL의 의미를 설명할 수 있습니다.
  - 서점 카탈로그 요구사항에 맞게 복합 기본 키(Author + Title)를 설계할 수 있습니다.
  - Python(boto3)과 AWS CLI로 테이블을 만들고 PartiQL로 항목을 넣고 조회할 수 있습니다.
---

> [!TIP]
> 13-1에서는 콘솔에서 클릭으로 테이블을 다뤘습니다. 실제 애플리케이션은 코드로 DynamoDB를 호출합니다. 이 차시와 다음 차시에서는 **서점의 제품 카탈로그**를 DynamoDB로 만듭니다. 이번에는 테이블을 모델링하고 Python(boto3)으로 만든 뒤, AWS CLI로 책 5권을 넣고 조회합니다. 모든 명령은 브라우저 안의 **AWS CloudShell**에서 실행합니다.

> [!DOWNLOAD]
> 준비물: AWS 계정(콘솔 로그인). 교안과 함께 제공된 `create_books_table.py`, `partiqlbatch.json`, `query_books.py`와 같은 내용을 이 가이드에서 CloudShell 명령으로 만듭니다. 이 차시에서 만드는 `Books` 테이블은 13-3에서 계속 쓰므로 지우지 않습니다.

> [!CONCEPT] DynamoDB 용어와 서점 데이터 모델
>
> | 용어 | 의미 | 관계형 DB와 비교 | 서점 예 |
> |---|---|---|---|
> | 테이블 | 데이터 모음 | 테이블 | `Books` |
> | 항목(Item) | 레코드 하나 | 행 | 책 한 권 |
> | 속성(Attribute) | 항목의 데이터 요소 | 열 | `Author`, `Title`, `Category`, `Formats` |
> | 기본 키 | 항목을 유일하게 식별 | 기본키 | `Author`(파티션 키) + `Title`(정렬 키) |
> | PartiQL | SQL 호환 질의 언어 | SQL | `INSERT INTO "Books" VALUE {...}` |
>
> `Formats`는 **맵(Map)** 속성으로, 판매 형식(Hardcover, Paperback, Audiobook)별 재고 번호를 한 속성 안에 담습니다. 관계형 DB라면 `book_formats` 테이블로 분리했을(11-2의 1NF) 데이터를 DynamoDB는 항목 안에 **중첩**해 한 번에 읽습니다.

> [!CONCEPT] 왜 Author + Title을 키로 할까?
>
> 서점 앱의 주요 조회는 "이 작가의 책 목록"과 "작가·제목으로 책 한 권 찾기"입니다. 작가를 파티션 키로 하면 같은 작가의 책이 한 파티션에 모여 **작가별 쿼리**가 빠르고, 제목을 정렬 키로 더하면 작가 + 제목이 유일한 식별자가 됩니다. "카테고리별 목록" 같은 다른 조회 패턴은 13-3에서 보조 인덱스로 해결합니다. DynamoDB는 이렇게 **조회 패턴을 먼저 정하고 키를 설계**합니다.

> [!ARCHITECTURE] 실습 아키텍처 다이어그램 - 코드로 DynamoDB 호출
>
> ```
> [AWS CloudShell (브라우저 터미널, 콘솔 권한)]
>     ├─ python3 create_books_table.py ──CreateTable──▶ [DynamoDB Books 테이블]
>     ├─ aws dynamodb batch-execute-statement ──PartiQL INSERT──▶ (책 5권)
>     └─ python3 query_books.py ──PartiQL SELECT──▶ 결과 출력
> ```

## 실습 시작 전 · 계정과 콘솔 준비

교안 `13-2_AWS DynamoDB_NoSQL 사용하여 애플리케이션 빌드1`를 보면서 진행합니다.

1. [AWS Management Console](https://console.aws.amazon.com/)에 로그인하고 오른쪽 위 리전이 **아시아 태평양(서울) ap-northeast-2**인지 확인합니다.
2. 콘솔 위쪽 검색창 옆의 **CloudShell** 아이콘(`>_`)을 클릭합니다. 화면 아래에 터미널이 열리고 프롬프트 `[cloudshell-user@ip-... ~]$`가 나올 때까지 기다립니다(처음에는 1~2분).
3. CloudShell에서 다음을 실행해 리전과 도구를 확인합니다.

```bash
aws configure get region      # ap-northeast-2 (콘솔 리전과 같음)
python3 -c "import boto3; print(boto3.__version__)"
aws sts get-caller-identity --query Arn --output text
```

> [!NOTE] 왜 CloudShell인가?
>
> 교안은 내 PC에 Python과 AWS CLI를 설치하고 `aws configure`로 **액세스 키**를 입력하는 방법을 안내합니다. CloudShell은 콘솔에 로그인한 권한을 그대로 쓰는 브라우저 터미널이라 **액세스 키를 만들거나 PC에 저장할 필요가 없고**, AWS CLI·Python·boto3가 미리 설치되어 있습니다. 교안의 AWS Cloud9은 2024년 7월부터 신규 고객에게 제공되지 않습니다. 내 PC에서 하려면 맨 끝의 **로컬 PC·코랩에서 실행할 경우**를 봅니다.

## 태스크 1: Books 테이블 만들기

4. CloudShell에서 실습 폴더를 만들고 테이블 생성 스크립트를 파일로 저장합니다. 아래 블록 전체를 복사해 붙여 넣고 [[Enter]]를 누르면 `create_books_table.py`가 만들어집니다.

```bash
mkdir -p ~/books && cd ~/books
cat > create_books_table.py <<'EOF'
import boto3

client = boto3.client('dynamodb', region_name='ap-northeast-2')   # 서울 리전

try:
    resp = client.create_table(
        TableName="Books",
        KeySchema=[
            {"AttributeName": "Author", "KeyType": "HASH"},    # 파티션 키
            {"AttributeName": "Title",  "KeyType": "RANGE"},   # 정렬 키
        ],
        AttributeDefinitions=[
            {"AttributeName": "Author", "AttributeType": "S"},
            {"AttributeName": "Title",  "AttributeType": "S"},
        ],
        ProvisionedThroughput={"ReadCapacityUnits": 1, "WriteCapacityUnits": 1},
    )
    print("Table created successfully!")
except Exception as e:
    print("Error creating table:")
    print(e)
EOF
```

5. 스크립트를 실행하고, 테이블이 **ACTIVE**가 될 때까지 기다립니다.

```bash
python3 create_books_table.py
aws dynamodb wait table-exists --table-name Books
aws dynamodb describe-table --table-name Books \
  --query "Table.[TableStatus, KeySchema]" --output json
```

> [!OUTPUT]
> ```
> Table created successfully!
> [
>     "ACTIVE",
>     [
>         { "AttributeName": "Author", "KeyType": "HASH" },
>         { "AttributeName": "Title",  "KeyType": "RANGE" }
>     ]
> ]
> ```

> [!NOTE] 확인 기준
>
> `ACTIVE`와 두 키가 보이고, DynamoDB 콘솔 **테이블** 목록(서울 리전)에도 `Books`가 나오면 성공입니다. `AttributeDefinitions`에는 **키로 쓰는 속성만** 적는다는 점을 기억합니다. `Category`, `Formats`는 미리 정의하지 않습니다.

✅ **태스크 완료**: boto3 `create_table`로 Books 테이블을 만들었습니다.

## 태스크 2: PartiQL로 책 5권 넣기

6. 다섯 개의 `INSERT` 문을 담은 `partiqlbatch.json`을 만듭니다.

```bash
cd ~/books
cat > partiqlbatch.json <<'EOF'
[
  {"Statement": "INSERT INTO \"Books\" VALUE {'Author':'Antje Barth','Title':'Data Science on AWS','Category':'Technology','Formats':{'Hardcover':'J4SUKVGU','Paperback':'D7YF4FCX'}}"},
  {"Statement": "INSERT INTO \"Books\" VALUE {'Author':'Julien Simon','Title':'Learn Amazon SageMaker','Category':'Technology','Formats':{'Hardcover':'Q7QWE3U2','Paperback':'ZVZAYY4F','Audiobook':'DJ9KS9NM'}}"},
  {"Statement": "INSERT INTO \"Books\" VALUE {'Author':'James Patterson','Title':'Along Came a Spider','Category':'Suspense','Formats':{'Hardcover':'C9NR6RJ7','Paperback':'37JVGDZG','Audiobook':'6348WX3U'}}"},
  {"Statement": "INSERT INTO \"Books\" VALUE {'Author':'Dr. Seuss','Title':'Green Eggs and Ham','Category':'Children','Formats':{'Hardcover':'GVJZQ7JK','Paperback':'A4TFUR98','Audiobook':'XWMGHW96'}}"},
  {"Statement": "INSERT INTO \"Books\" VALUE {'Author':'William Shakespeare','Title':'Hamlet','Category':'Drama','Formats':{'Hardcover':'GVJZQ7JK','Paperback':'A4TFUR98','Audiobook':'XWMGHW96'}}"}
]
EOF
```

7. AWS CLI로 다섯 문장을 한 번에 실행합니다.

```bash
aws dynamodb batch-execute-statement --statements file://partiqlbatch.json
```

> [!OUTPUT]
> ```
> {
>     "Responses": [
>         { "TableName": "Books" },
>         { "TableName": "Books" },
>         { "TableName": "Books" },
>         { "TableName": "Books" },
>         { "TableName": "Books" }
>     ]
> }
> ```

8. 개수를 확인합니다.

```bash
aws dynamodb scan --table-name Books --select COUNT
```

> [!NOTE] 확인 기준
>
> `"Count": 5`가 나오면 성공입니다. 같은 파일을 한 번 더 실행하면 각 응답에 `"Code": "DuplicateItem"` 오류가 붙습니다. PartiQL `INSERT`는 같은 기본 키가 있으면 덮어쓰지 않고 거부하기 때문입니다(13-1 콘솔의 항목 생성(PutItem)은 덮어씀).

✅ **태스크 완료**: PartiQL INSERT로 책 5권을 넣었습니다.

## 태스크 3: 항목 조회와 결과 변환

9. 작가와 제목으로 책 한 권을 조회하는 `query_books.py`를 만들고 실행합니다.

```bash
cat > query_books.py <<'EOF'
import boto3

dynamodb = boto3.client('dynamodb', region_name='ap-northeast-2')

resp = dynamodb.execute_statement(
    Statement="SELECT * FROM Books WHERE Author = 'Antje Barth' AND Title = 'Data Science on AWS'"
)
print(resp['Items'])
EOF
python3 query_books.py
```

> [!OUTPUT]
> ```
> [{'Title': {'S': 'Data Science on AWS'}, 'Formats': {'M': {'Hardcover': {'S': 'J4SUKVGU'}, 'Paperback': {'S': 'D7YF4FCX'}}}, 'Author': {'S': 'Antje Barth'}, 'Category': {'S': 'Technology'}}]
> ```
> 속성의 순서는 실행할 때마다 다를 수 있습니다.

10. 저수준 클라이언트(`boto3.client`)는 값마다 `{'S': ...}`, `{'M': ...}` 같은 **자료형 래퍼**를 붙여 돌려줍니다. 일반 파이썬 딕셔너리로 바꾸는 `query_result_fix.py`를 실행합니다.

```bash
cat > query_result_fix.py <<'EOF'
import boto3
from boto3.dynamodb.types import TypeDeserializer

dynamodb = boto3.client('dynamodb', region_name='ap-northeast-2')
deser = TypeDeserializer()

resp = dynamodb.execute_statement(
    Statement="SELECT * FROM Books WHERE Author = 'Antje Barth' AND Title = 'Data Science on AWS'"
)
for item in resp['Items']:
    book = {k: deser.deserialize(v) for k, v in item.items()}
    print(book)
EOF
python3 query_result_fix.py
```

> [!OUTPUT]
> ```
> {'Title': 'Data Science on AWS', 'Formats': {'Hardcover': 'J4SUKVGU', 'Paperback': 'D7YF4FCX'}, 'Author': 'Antje Barth', 'Category': 'Technology'}
> ```

11. 작가 한 명의 모든 책처럼 **파티션 키만** 조건으로 줘도 됩니다. `Statement`를 아래처럼 바꿔 실행해 봅니다.

```sql
SELECT Title, Category FROM Books WHERE Author = 'Julien Simon'
```

> [!NOTE] 확인 기준
>
> 9번은 자료형 래퍼가 붙은 1건, 10번은 래퍼 없는 딕셔너리 1건, 11번은 `Learn Amazon SageMaker` 1건이 나오면 성공입니다. `WHERE`에 **파티션 키 조건이 있으면** DynamoDB는 내부적으로 쿼리를 쓰고, 없으면 전체 스캔이 됩니다.

✅ **태스크 완료**: PartiQL SELECT로 항목을 조회하고 결과를 파이썬 값으로 바꿨습니다.

> [!TROUBLESHOOTING]
>
> | 증상 | 원인 | 확인·해결 |
> |---|---|---|
> | `ResourceInUseException: Table already exists` | 이미 Books 테이블이 있음 | 정상입니다. 다음 단계로 진행하거나, 처음부터 하려면 콘솔에서 삭제 후 다시 실행 |
> | `ResourceNotFoundException` | 테이블 생성 전 INSERT, 또는 다른 리전 | `aws configure get region`과 콘솔 리전 확인, `wait table-exists` 후 실행 |
> | `Error parsing parameter '--statements'` | JSON 문법 오류(따옴표, 쉼표) | `python3 -m json.tool partiqlbatch.json`으로 검사 |
> | `AccessDeniedException` | IAM 권한 부족(학교 계정 등) | 계정 관리자에게 DynamoDB 권한 요청 |
> | `ProvisionedThroughputExceededException` | 1 RCU·1 WCU에서 요청이 몰림 | 몇 초 뒤 다시 실행(boto3가 자동 재시도도 함) |

### 제출

| 항목 | 내용 |
|---|---|
| 테이블 | 5번 `describe-table` 출력 캡처 |
| 데이터 | 콘솔 **표 항목 탐색**에서 5개 항목이 보이는 화면 |
| 조회 | 9·10번 출력을 비교하고, 자료형 래퍼가 왜 붙는지 2문장 |

## 리소스 정리

> [!WARNING]
> `Books` 테이블은 **13-3에서 계속 사용**하므로 지우지 않습니다. 1 RCU·1 WCU 프로비저닝은 프리 티어(25 RCU·25 WCU) 안이라 남겨 두어도 비용이 거의 없습니다. 13-3을 하지 않는다면 13-3의 **리소스 정리**대로 삭제합니다.

### 태스크 1: 상태 확인

1. CloudShell은 창을 닫아도 홈 폴더(`~/books`)의 파일이 유지됩니다(오래 쓰지 않으면 삭제될 수 있음). 터미널 창만 닫습니다.
2. DynamoDB 콘솔에서 `Books` 하나만 남아 있고 13-1의 `Music`은 삭제되었는지 확인합니다.

✅ **리소스 정리 완료**: Books 테이블을 다음 차시용으로 남겼습니다.

## 💡 핵심 포인트 정리

🧭
**조회 패턴이 키를 정한다**
"작가별 목록", "작가·제목으로 한 권"이라는 조회 패턴에서 Author(파티션) + Title(정렬) 키가 나왔습니다.

🐍
**boto3와 AWS CLI**
`create_table`로 테이블을, `batch-execute-statement`로 PartiQL 문장 여러 개를 한 번에 실행합니다.

🧾
**PartiQL과 자료형 래퍼**
SQL처럼 INSERT·SELECT를 쓰되, 저수준 클라이언트 결과에는 `S`, `M` 같은 자료형이 붙으므로 `TypeDeserializer`로 풉니다.

## 로컬 PC·코랩에서 실행할 경우

CloudShell 대신 내 PC나 Google Colab에서 같은 코드를 실행할 수 있습니다. 둘 다 **IAM 사용자 액세스 키**가 필요합니다.

| 환경 | 준비 | 자격 증명 위치 |
|---|---|---|
| 내 PC | [Python 설치](https://www.python.org/downloads/), `pip install boto3`, [AWS CLI 설치](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) 후 `aws configure`(리전 `ap-northeast-2`, 출력 `json`) | PC의 `~/.aws/credentials` 파일 |
| 코랩 | `!pip install -q boto3` | 🔑 **보안 비밀**에 `AWS_ACCESS_KEY`, `AWS_SECRET_KEY` 등록 후 `boto3.client('dynamodb', region_name='ap-northeast-2', aws_access_key_id=userdata.get('AWS_ACCESS_KEY'), aws_secret_access_key=userdata.get('AWS_SECRET_KEY'))` |

| 가이드 태스크 | 실행 위치 |
|---|---|
| 태스크 1 테이블 만들기 | 내 PC: 같은 `.py` 파일 저장 후 `python create_books_table.py` / 코랩: 셀에 코드 붙여 넣고 `boto3.client(...)`만 보안 비밀 방식으로 변경 |
| 태스크 2 책 5권 넣기 | 내 PC: `aws dynamodb batch-execute-statement --statements file://partiqlbatch.json` / 코랩: `client.batch_execute_statement(Statements=json.load(open("partiqlbatch.json")))` |
| 태스크 3 조회 | 내 PC·코랩 모두 `query_books.py`, `query_result_fix.py` 코드를 그대로 실행 |

> [!WARNING] 액세스 키 관리
>
> 액세스 키는 코드·노트북·과제 파일·GitHub에 절대 넣지 않습니다. 실습용 IAM 사용자에는 DynamoDB 권한만 주고, 학기가 끝나면 **IAM → 사용자 → 보안 자격 증명**에서 키를 비활성화·삭제합니다.
