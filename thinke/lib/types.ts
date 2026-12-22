export type AssignmentSource = 'manual' | 'ics' | 'csv' | 'classroom' | 'teams';
export type AssignmentStatus = 'pending' | 'submitted' | 'dismissed';
export type AssignmentPriority = 'low' | 'normal' | 'high';

export interface Assignment {
  id: string;
  course_id: string | null;
  course_name: string | null;
  source: AssignmentSource;
  external_id: string | null;
  title: string;
  description: string | null;
  url: string | null;
  due_at: string | null; // ISO UTC string
  status: AssignmentStatus;
  priority: AssignmentPriority;
  created_at: string;
  updated_at: string;
}

export interface AssignmentInput {
  course_name?: string | null;
  source: AssignmentSource;
  external_id?: string | null;
  title: string;
  description?: string | null;
  url?: string | null;
  due_at?: string | null; // ISO UTC string
  priority?: AssignmentPriority;
}