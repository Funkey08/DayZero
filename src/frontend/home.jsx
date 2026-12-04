// Day Zero across every project (jira:globalPage).
import React from 'react';
import ForgeReconciler from '@forge/react';
import { Dashboard } from './dashboard';

function App() {
  return <Dashboard projectKey={null} allProjects />;
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
