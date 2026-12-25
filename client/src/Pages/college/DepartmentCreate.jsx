// client/src/Pages/college/DepartmentCreate.jsx
// Redirects to DepartmentList — create form is a modal there

import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

export default function DepartmentCreate() {
  const navigate = useNavigate();
  useEffect(() => {
    navigate('/college/departments', { replace: true });
  }, [navigate]);
  return null;
}