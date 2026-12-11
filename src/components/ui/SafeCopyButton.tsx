import React, { useState } from 'react';
import Button from '@cloudscape-design/components/button';
import Popover from '@cloudscape-design/components/popover';
import StatusIndicator from '@cloudscape-design/components/status-indicator';

// 클립보드 API가 막힌 환경(iframe 미리보기, http, 일부 인앱 브라우저)에서도 복사되도록
// navigator.clipboard 실패 시 textarea + execCommand('copy')로 대체합니다.
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* 아래 대체 방식으로 진행 */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

interface Props {
  textToCopy: string;
  copyButtonAriaLabel?: string;
  copySuccessText?: string;
  copyErrorText?: string;
  variant?: 'icon' | 'button';
}

export const SafeCopyButton: React.FC<Props> = ({
  textToCopy,
  copyButtonAriaLabel = '복사',
  copySuccessText = '복사됨',
  copyErrorText = '복사하지 못했습니다. 코드를 드래그해 직접 복사하세요.',
  variant = 'icon',
}) => {
  const [ok, setOk] = useState<boolean | null>(null);
  return (
    <Popover
      size="small"
      position="top"
      triggerType="custom"
      dismissButton={false}
      content={
        <StatusIndicator type={ok === false ? 'error' : 'success'}>
          {ok === false ? copyErrorText : copySuccessText}
        </StatusIndicator>
      }
    >
      <Button
        variant={variant === 'icon' ? 'inline-icon' : 'normal'}
        iconName="copy"
        ariaLabel={copyButtonAriaLabel}
        onClick={async () => setOk(await copyText(textToCopy))}
      >
        {variant === 'button' ? '복사' : undefined}
      </Button>
    </Popover>
  );
};
