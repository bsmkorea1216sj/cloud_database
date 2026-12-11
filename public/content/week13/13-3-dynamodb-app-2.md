---
title: 'NoSQL 애플리케이션 빌드 2: 보조 인덱스와 항목 수정'
week: 13
session: 3
awsServices:
  - Amazon DynamoDB
  - AWS CloudShell
learningObjectives:
  - 글로벌 보조 인덱스(GSI)가 필요한 이유와 동작 방식을 설명할 수 있습니다.
  - UpdateTable API로 기존 테이블에 GSI를 추가하고 인덱스로 쿼리할 수 있습니다.
  - PartiQL UPDATE로 중첩 속성을 추가·제거하고 테이블을 삭제할 수 있습니다.
---

> [!TIP]
> 13-2에서 만든 `Books` 테이블은 "작가별" 조회에는 빠르지만, "**기술 서적 전체**"처럼 카테고리로 찾으려면 전체를 스캔해야 합니다. 이 차시에서는 `Category`를 키로 하는 **글로벌 보조 인덱스(GSI)**를 추가해 카테고리별 조회를 빠르게 만들고, 새 판매 형식(오디오북)을 추가했다가 제거하는 **항목 수정**을 해 봅니다. 마지막에 테이블을 삭제합니다.

> [!DOWNLOAD]
> 준비물: 13-2에서 만든 `Books` 테이블(책 5권)과 CloudShell의 `~/books` 폴더. 교안과 함께 제공된 `update_gsi.py`, `query_gsi.py`, `Update_audiobook.py`, `remove_audiobook.py`, `delete_table.py`와 같은 내용을 이 가이드에서 만듭니다.

> [!CONCEPT] 보조 인덱스는 왜 필요할까?
>
> DynamoDB의 쿼리는 **기본 키 조건**만 받습니다. `Books`의 기본 키는 Author + Title이라 `Category = 'Technology'`로는 쿼리할 수 없고, 스캔 후 거르면 5권을 모두 읽습니다. **글로벌 보조 인덱스(GSI)**는 다른 속성(`Category`)을 키로 하는 **별도 사본 테이블**을 DynamoDB가 자동으로 관리하는 것입니다. 책의 목차와 별개로 "카테고리별 색인"을 하나 더 두는 것과 같습니다.
>
> | 구분 | 글로벌 보조 인덱스(GSI) | 로컬 보조 인덱스(LSI) |
> |---|---|---|
> | 키 | 테이블과 **다른** 파티션 키(+정렬 키) | 테이블과 **같은** 파티션 키, 다른 정렬 키 |
> | 생성 시점 | 테이블 생성 후에도 추가·삭제 가능 | **테이블 생성 때만** |
> | 용량 | 인덱스별 RCU·WCU 따로 | 테이블 용량 공유 |
> | 일관성 | 최종적 일관성만 | 강력한 일관성 가능 |
>
> **프로젝션**은 인덱스에 복사할 속성을 정합니다. `ALL`은 모든 속성, `KEYS_ONLY`는 키만, `INCLUDE`는 지정한 속성만 복사합니다. 많이 복사할수록 조회는 편하지만 저장·쓰기 비용이 늘어납니다.

> [!ARCHITECTURE] 실습 아키텍처 다이어그램 - 테이블과 GSI
>
> ```
> [Books 테이블]  키: Author + Title         (작가별 조회)
>       │  항목을 쓰면 DynamoDB가 자동 복제(비동기)
>       ▼
> [CategoryIndex]  키: Category, 프로젝션 ALL  (카테고리별 조회)
>
> CloudShell: update_gsi.py → query_gsi.py → update_item.py → remove_attr.py → delete_table.py
> ```

## 실습 시작 전 · 계정과 콘솔 준비

교안 `13-3_AWS DynamoDB_NoSQL 사용하여 애플리케이션 빌드2`를 보면서 진행합니다.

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

4. 13-2의 테이블과 데이터가 남아 있는지 확인합니다.

```bash
cd ~/books 2>/dev/null || mkdir -p ~/books && cd ~/books
aws dynamodb scan --table-name Books --select COUNT --query Count
```

> [!NOTE] 확인 기준
>
> `5`가 나오면 준비 완료입니다. `ResourceNotFoundException`이 나오면 13-2의 태스크 1~2(테이블 생성, 책 5권 넣기)를 먼저 실행합니다.

## 태스크 1: Category 글로벌 보조 인덱스 추가

5. 기존 테이블에 GSI를 추가하는 `update_gsi.py`를 만들고 실행합니다.

```bash
cat > update_gsi.py <<'EOF'
import boto3

client = boto3.client('dynamodb', region_name='ap-northeast-2')

try:
    resp = client.update_table(
        TableName="Books",
        # 인덱스 키로 쓸 속성은 자료형을 정의해야 함
        AttributeDefinitions=[
            {"AttributeName": "Category", "AttributeType": "S"},
        ],
        GlobalSecondaryIndexUpdates=[
            {
                "Create": {
                    "IndexName": "CategoryIndex",
                    "KeySchema": [
                        {"AttributeName": "Category", "KeyType": "HASH"},
                    ],
                    "Projection": {"ProjectionType": "ALL"},
                    "ProvisionedThroughput": {
                        "ReadCapacityUnits": 1,
                        "WriteCapacityUnits": 1,
                    },
                }
            }
        ],
    )
    print("Secondary index added!")
except Exception as e:
    print("Error updating table:")
    print(e)
EOF
python3 update_gsi.py
```

6. 인덱스가 만들어질 때까지 상태를 확인합니다. 기존 항목을 인덱스에 채우는 **백필(backfill)** 때문에 몇 분 걸릴 수 있습니다. `ACTIVE`가 나올 때까지 30초 간격으로 다시 실행합니다.

```bash
aws dynamodb describe-table --table-name Books \
  --query "Table.GlobalSecondaryIndexes[].[IndexName, IndexStatus, ItemCount]" --output table
```

> [!OUTPUT]
> ```
> Secondary index added!
> -------------------------------------
> |           DescribeTable           |
> +----------------+----------+-------+
> |  CategoryIndex |  ACTIVE  |  0    |
> +----------------+----------+-------+
> ```
> `CREATING`이면 아직 만드는 중입니다. `ItemCount`는 약 6시간마다 갱신되므로 0으로 보여도 정상입니다.

> [!NOTE] 확인 기준
>
> `IndexStatus`가 `ACTIVE`이고, 콘솔 `Books` → **인덱스** 탭에 `CategoryIndex`(파티션 키 `Category (S)`, 프로젝션 `ALL`)가 보이면 성공입니다.

✅ **태스크 완료**: 테이블을 멈추지 않고 GSI를 추가했습니다.

## 태스크 2: 인덱스로 카테고리 조회

7. `CategoryIndex`로 기술 서적을 쿼리하는 `query_gsi.py`를 만들고 실행합니다.

```bash
cat > query_gsi.py <<'EOF'
import boto3

client = boto3.client('dynamodb', region_name='ap-northeast-2')

resp = client.query(
    TableName='Books',
    IndexName='CategoryIndex',                        # 카테고리별 색인 사용
    KeyConditionExpression='Category = :categoryValue',
    ExpressionAttributeValues={':categoryValue': {'S': 'Technology'}},
)

print("Count:", resp['Count'], "/ ScannedCount:", resp['ScannedCount'])
for item in resp['Items']:
    print(item['Author']['S'], '-', item['Title']['S'])
EOF
python3 query_gsi.py
```

> [!OUTPUT]
> ```
> Count: 2 / ScannedCount: 2
> Antje Barth - Data Science on AWS
> Julien Simon - Learn Amazon SageMaker
> ```
> 두 책의 순서는 다를 수 있습니다.

8. 같은 조건을 **스캔 + 필터**로 실행해 읽은 항목 수를 비교합니다.

```bash
aws dynamodb scan --table-name Books \
  --filter-expression "Category = :c" \
  --expression-attribute-values '{":c":{"S":"Technology"}}' \
  --query "[Count, ScannedCount]"
```

> [!OUTPUT]
> ```
> [
>     2,
>     5
> ]
> ```

9. 콘솔 **PartiQL 편집기**에서도 인덱스를 지정해 조회할 수 있습니다.

```sql
SELECT Author, Title FROM "Books"."CategoryIndex" WHERE Category = 'Technology';
```

> [!CONCEPT] ScannedCount가 왜 중요할까?
>
> 과금과 속도는 **결과 개수(Count)가 아니라 읽은 개수(ScannedCount)**를 따릅니다. 5권일 때는 차이가 3건이지만, 책이 100만 권이고 기술 서적이 1만 권이면 스캔은 100만 건을, 인덱스 쿼리는 1만 건만 읽습니다. 10-2에서 본 PostgreSQL의 Seq Scan과 Index Scan의 차이와 같은 원리입니다.

✅ **태스크 완료**: GSI 쿼리와 스캔의 읽기 양을 비교했습니다.

## 태스크 3: 항목 속성 추가와 제거

10. `Data Science on AWS`에 오디오북 형식이 새로 나왔다고 가정하고 `Formats` 맵 안에 `Audiobook`을 추가합니다.

```bash
cat > update_item.py <<'EOF'
import boto3

dynamodb = boto3.client('dynamodb', region_name='ap-northeast-2')

dynamodb.execute_statement(
    Statement='''
    UPDATE Books
    SET Formats.Audiobook = 'JCV555'
    WHERE Author = 'Antje Barth' AND Title = 'Data Science on AWS'
    '''
)
print("Update completed.")
EOF
python3 update_item.py
python3 query_result_fix.py
```

> [!OUTPUT]
> ```
> Update completed.
> {'Title': 'Data Science on AWS', 'Formats': {'Hardcover': 'J4SUKVGU', 'Paperback': 'D7YF4FCX', 'Audiobook': 'JCV555'}, 'Author': 'Antje Barth', 'Category': 'Technology'}
> ```

11. 오디오북 판매가 중단되었다고 가정하고 같은 속성을 제거합니다.

```bash
cat > remove_attr.py <<'EOF'
import boto3

dynamodb = boto3.client('dynamodb', region_name='ap-northeast-2')

dynamodb.execute_statement(
    Statement='''
    UPDATE Books
    REMOVE Formats.Audiobook
    WHERE Author = 'Antje Barth' AND Title = 'Data Science on AWS'
    '''
)
print("Attribute removed successfully.")
EOF
python3 remove_attr.py
python3 query_result_fix.py
```

> [!NOTE] 확인 기준
>
> 10번 뒤에는 `Formats`에 `Audiobook: JCV555`가 있고, 11번 뒤에는 다시 `Hardcover`, `Paperback` 두 개만 남으면 성공입니다. `query_result_fix.py`가 없으면 13-2 태스크 3의 10번 단계로 다시 만듭니다. PartiQL `UPDATE`는 `WHERE`에 **기본 키 전체**(Author와 Title)가 있어야 하며, 한 문장으로 한 항목만 수정합니다.

> [!CONCEPT] 관계형 DB였다면 어떻게 했을까?
>
> 정규화한 설계라면 `book_formats(book_id, format, stock_no)` 테이블에 `INSERT`와 `DELETE`를 했을 것입니다. DynamoDB는 형식 정보를 항목 안의 맵으로 두었기 때문에 `SET`과 `REMOVE`로 **중첩 경로(`Formats.Audiobook`)**만 바꿉니다. 대신 "오디오북이 있는 모든 책"처럼 맵 안을 기준으로 찾는 조회는 스캔이 필요합니다.

✅ **태스크 완료**: 중첩 속성을 추가하고 제거했습니다.

> [!TROUBLESHOOTING]
>
> | 증상 | 원인 | 확인·해결 |
> |---|---|---|
> | `Attempting to create an index which already exists` | `update_gsi.py`를 두 번 실행 | 정상입니다. 6번으로 상태만 확인 |
> | `query_gsi.py`에서 `The table does not have the specified index` | 인덱스가 아직 `CREATING` | 6번 명령으로 `ACTIVE`가 될 때까지 기다림 |
> | 쿼리 결과 `Count: 0` | 대소문자 불일치(`technology`) | 값은 대소문자를 구분하므로 `Technology` 그대로 입력 |
> | `ValidationException: Where clause does not contain a mandatory equality on all key attributes` | UPDATE의 WHERE에 Title 누락 | Author와 Title 조건을 모두 넣음 |
> | `LimitExceededException` | 테이블당 동시에 만들 수 있는 GSI 수 초과 | 이전 인덱스 생성이 끝난 뒤 다시 시도 |

### 제출

| 항목 | 내용 |
|---|---|
| 인덱스 | 콘솔 **인덱스** 탭의 `CategoryIndex` 캡처 |
| 비교 | 7번과 8번의 `Count`·`ScannedCount`, 차이의 이유 2문장 |
| 수정 | 10번과 11번 뒤 `query_result_fix.py` 출력 |
| 설계 | "출간 연도별 목록" 조회가 추가된다면 어떤 GSI를 만들지(파티션 키·정렬 키·프로젝션) |

## 리소스 정리

> [!WARNING]
> `Books` 테이블과 `CategoryIndex`는 이 차시로 끝납니다. 테이블을 삭제하면 **인덱스와 모든 항목이 함께 삭제**되며 되돌릴 수 없습니다.

### 태스크 1: 테이블 삭제

1. 테이블 삭제 스크립트를 만들고 실행합니다.

```bash
cd ~/books
cat > delete_table.py <<'EOF'
import boto3

client = boto3.client('dynamodb', region_name='ap-northeast-2')

try:
    client.delete_table(TableName='Books')
    print("Table deleted!")
except Exception as e:
    print("Error deleting table:")
    print(e)
EOF
python3 delete_table.py
aws dynamodb wait table-not-exists --table-name Books && echo "Books 삭제 확인"
aws dynamodb list-tables
```

2. 출력에 `Table deleted!`, `Books 삭제 확인`이 나오고 `list-tables`의 `TableNames`에 `Books`가 없는지 확인합니다. 콘솔 **테이블** 목록에서도 사라졌는지 봅니다.
3. (선택) CloudShell의 실습 파일도 지우려면 `rm -rf ~/books`를 실행합니다.

✅ **리소스 정리 완료**: Books 테이블과 인덱스를 삭제했습니다.

## 💡 핵심 포인트 정리

📇
**GSI = 다른 키로 만든 색인**
기본 키가 아닌 속성(`Category`)으로 쿼리하려면 GSI를 추가하며, 테이블을 멈추지 않고 나중에 만들 수 있습니다.

📉
**Count보다 ScannedCount**
비용과 속도는 읽은 항목 수로 정해집니다. 스캔 + 필터 대신 인덱스 쿼리를 씁니다.

✏️
**중첩 속성은 SET·REMOVE**
PartiQL `UPDATE`에 기본 키 전체를 주고 `Formats.Audiobook` 같은 경로로 맵 안의 값만 바꿉니다.

## 로컬 PC·코랩에서 실행할 경우

CloudShell 대신 내 PC나 Google Colab에서 같은 코드를 실행할 수 있습니다. 둘 다 **IAM 사용자 액세스 키**가 필요합니다.

| 환경 | 준비 | 자격 증명 위치 |
|---|---|---|
| 내 PC | [Python 설치](https://www.python.org/downloads/), `pip install boto3`, [AWS CLI 설치](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) 후 `aws configure`(리전 `ap-northeast-2`, 출력 `json`) | PC의 `~/.aws/credentials` 파일 |
| 코랩 | `!pip install -q boto3` | 🔑 **보안 비밀**에 `AWS_ACCESS_KEY`, `AWS_SECRET_KEY` 등록 후 `boto3.client('dynamodb', region_name='ap-northeast-2', aws_access_key_id=userdata.get('AWS_ACCESS_KEY'), aws_secret_access_key=userdata.get('AWS_SECRET_KEY'))` |

| 가이드 태스크 | 실행 위치 |
|---|---|
| 태스크 1 GSI 추가 | 내 PC: `python update_gsi.py`, 상태는 `aws dynamodb describe-table` / 코랩: 셀에서 `client.update_table(...)` 후 `client.describe_table(TableName="Books")` |
| 태스크 2 인덱스 조회 | `query_gsi.py` 코드 그대로 실행, 스캔 비교는 `client.scan(..., FilterExpression=...)` |
| 태스크 3 수정·제거 | `update_item.py`, `remove_attr.py` 코드 그대로 실행 |
| 리소스 정리 | `delete_table.py` 실행 후 콘솔에서 테이블이 사라졌는지 확인 |

> [!WARNING] 액세스 키 관리
>
> 액세스 키는 코드·노트북·과제 파일·GitHub에 절대 넣지 않습니다. 실습용 IAM 사용자에는 DynamoDB 권한만 주고, 학기가 끝나면 **IAM → 사용자 → 보안 자격 증명**에서 키를 비활성화·삭제합니다.
