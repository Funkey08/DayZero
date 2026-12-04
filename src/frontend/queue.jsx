// Day Zero clocks for one service project (jiraServiceManagement:queuePage).
import React from 'react';
import ForgeReconciler, { useProductContext } from '@forge/react';
import { Dashboard } from './dashboard';
import { Loading } from './shared';

function App() {
  const context = useProductContext();
  const projectKey = context?.extension?.project?.key;
  if (!context) return <Loading label="Loading Day Zero" />;
  return <Dashboard projectKey={projectKey} allProjects={false} />;
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
