import { serverSideTranslations } from 'next-i18next/pages/serverSideTranslations';
import type { GetServerSideProps } from 'next';

import UsersPage from '@/components/users/UsersPage';

export default UsersPage;

export const getServerSideProps: GetServerSideProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale || 'en', ['common'])),
  },
});
