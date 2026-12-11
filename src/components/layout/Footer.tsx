import React from 'react'
import { copyright } from '@/data/siteConfig'
import '@/styles/footer.css'

interface FooterProps {
    variant?: 'light' | 'dark'
}

export const Footer: React.FC<FooterProps> = ({ variant = 'light' }) => {
    return (
        <footer className={`app-footer app-footer--${variant}`}>
            <div className="app-footer-content">
                <p className="app-footer-copyright">
                    {copyright}
                </p>
                <p className="app-footer-credit">
                    교안: 클라우드데이터베이스 · 실습 환경: AWS(서울 리전)
                </p>
            </div>
        </footer>
    )
}
