import React, { useEffect, useState } from 'react';
import { Container, Header, SpaceBetween, Spinner, Alert } from '@cloudscape-design/components';
import { MarkdownRenderer } from '@/components/markdown/MarkdownRenderer';
import { loadMarkdownFile } from '@/utils/markdownLoader';
import '@/styles/environment-setup.css';
import '@/styles/info-boxes.css';

export const EnvironmentSetup: React.FC = () => {
  const [content, setContent] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadMarkdownFile('/content/setup/aws-setup.md')
      .then((d) => setContent(d.content))
      .catch(() => setError('환경 설정 안내를 불러오지 못했습니다.'));
  }, []);

  return (
    <SpaceBetween direction="vertical" size="l">
      <Container
        header={
          <Header variant="h1" description="AWS 실습을 시작하기 전에 준비할 계정, 도구, 비용 관리와 리소스 삭제 방법">
            환경 설정
          </Header>
        }
      >
        {error ? (
          <Alert type="error">{error}</Alert>
        ) : content ? (
          <MarkdownRenderer content={content} />
        ) : (
          <Spinner size="large" />
        )}
      </Container>
    </SpaceBetween>
  );
};
