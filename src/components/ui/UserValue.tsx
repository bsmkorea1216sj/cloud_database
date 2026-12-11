import React from 'react'
import { SafeCopyButton } from '@/components/ui/SafeCopyButton';
import '@/styles/user-value.css'

interface UserValueProps {
    children: React.ReactNode
    className?: string
    copyable?: boolean
}

export const UserValue: React.FC<UserValueProps> = ({
    children,
    copyable = true,
}) => {
    const textValue = typeof children === 'string'
        ? children.replace(/\s+/g, ' ').trim()
        : String(children).replace(/\s+/g, ' ').trim()

    return (
        <span className="user-value-wrapper">
            {copyable && (
                <span className="user-value-copy-button">
                    <SafeCopyButton
                        copyButtonAriaLabel={`${textValue} 복사`}
                                                copySuccessText="복사됨"
                        textToCopy={textValue}
                        variant="icon"
                    />
                </span>
            )}
            <code className="user-value-code">
                {textValue}
            </code>
        </span>
    )
}

export default UserValue
