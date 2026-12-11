# 한양대학교 ERICA 클라우드데이터베이스 가이드북

AWS 기반 15주 실습 가이드북(Amazon RDS for PostgreSQL · Amazon DynamoDB). cloud_architecture 가이드 사이트와 같은 구조(Vite + React + Cloudscape)입니다.

- 배포: https://bsmkorea1216sj.github.io/cloud_database/
- 기준 교안: Google Drive `(G)Lesson\AWS강좌\(G)클라우드데이터베이스\(G)CD 학습자_강의자료` (교안 PDF·PPTX와 코랩 원본은 Drive에만 두고 저장소에는 가이드만 둡니다)
- 실습 DB: RDS PostgreSQL에 복원한 `dvdrental` 샘플 데이터베이스

## 구성

| 경로 | 내용 |
|---|---|
| `src/data/curriculum.ts` | 15주 41차시 커리큘럼(제목, 설명, 학습 목표, 마크다운 경로). 8주·15주는 시험 |
| `src/data/siteConfig.ts` | 학교·과목·학기·교수 정보 |
| `src/data/helpTerms.ts` | 용어 사전 |
| `public/content/weekN/N-S-slug.md` | 차시별 가이드 |
| `public/content/setup/aws-setup.md` | 환경 설정(계정, 도구, 비용, 리소스 삭제) |

작성 규칙은 cloud_architecture 저장소의 `CA강의.md`를 따릅니다. 가이드를 추가하면 해당 차시의 `hasContent`를 `true`로 바꿉니다.

## 로컬 실행

```bash
npm install
npm run dev
```

## 배포

`main`에 푸시하면 `.github/workflows/deploy.yml`이 빌드해 GitHub Pages에 배포합니다(Settings → Pages → Source: GitHub Actions).
