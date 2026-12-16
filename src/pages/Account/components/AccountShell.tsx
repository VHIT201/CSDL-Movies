import React from 'react';

interface AccountShellProps {
    eyebrow: string;
    title: string;
    description: string;
    children: React.ReactNode;
    action?: React.ReactNode;
}

const AccountShell: React.FC<AccountShellProps> = ({ eyebrow, title, description, children, action }) => {
    return (
        <main className="min-h-dvh w-full bg-black-main px-4 pb-20 pt-28 md:px-8 xl:px-16">
            <div className="mx-auto max-w-screen-xl">
                <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                    <div className="max-w-2xl text-left">
                        <p className="mb-3 inline-flex rounded-lg border border-red-main/30 bg-red-main/10 px-3 py-1 text-sm font-semibold text-red-main">
                            {eyebrow}
                        </p>
                        <h1 className="text-balance text-3xl font-bold text-white md:text-5xl">{title}</h1>
                        <p className="text-pretty mt-3 text-sm leading-6 text-gray-400 md:text-base">{description}</p>
                    </div>
                    {action}
                </div>
                {children}
            </div>
        </main>
    );
};

export default AccountShell;
