export interface JobApplication {
  id: number;
  company_name: string;
  job_name: string;
  job_id: string;
  application_status: string;
  deadline: string;
  created_at: string;
  updated_at: string;
  user_id: string;
  cycle: string;
  sender_name: string;
  sender_email: string;
  additional_info: string | null;
  logo_url?: string;
  location?: string;
  order?: number;
}

export interface Cycle {
  label: string;
  value: string;
  startDate: string;
  endDate: string;
  total_application_count: number;
  total_oa_count: number;
  total_interview_count: number;
  total_offer_count: number;
  total_rejection_count: number;
  total_other_count: number;
}

export interface ApplicationStats {
  all: number;
  applied: number;
  oa: number;
  interview: number;
  offer: number;
  rejection: number;
  other: number;
}

export interface Company {
  name: string;
  logo_url?: string;
  description?: string;
  num_emp_lower?: number;
  num_emp_upper?: number;
  address?: string;
  website?: string;
  industry?: string;
}

export interface Job {
  id: number;
  title: string;
  description: string;
  experience?: string;
  job_level: string;
  salary_min?: number;
  salary_max?: number;
  location: string;
  is_remote: boolean;
  date_posted: string;
  job_url?: string;
  company?: Company;
}
