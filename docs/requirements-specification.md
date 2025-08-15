# Software Requirement Specification

## Problem Statement

Applicants often struggle to track multiple applications, leading to disorganization and missed opportunities (https://blog.hiringthing.com/job-application-statistics). Manually extracting job-related details from emails is time-consuming and inefficient. This project simplifies the process by organizing job applications from emails and displaying them in a clear, structured dashboard, making job tracking easier and more efficient.

## Proposed Solution

A full-stack web application that streamlines the job application process by automatically pulling job-related emails from a linked email account, extracting key information, and organizing applications into a structured and visually appealing dashboard.

## Potential Clients

Job applicants

## Functional Requirements

**Essential** (must-have)

- As a job applicant, I want to log in to Summit using my Gmail account to easily access the app without creating a separate account.
- As a job applicant, I want to see jobs I applied for as well as their status (OA, interview, reject, etc.) to know which jobs to expect a response from.
- As a job applicant, I want the stats (applied, in-progress, rejected, accepted) to automatically update without having to do the adding myself.
- As a job applicant, I want to have a cycle with a range of dates so that each cycle contains a list of applications pulled from my email from the range.
- As a job applicant, I want to know my assessment details (Hackerrank, HireVue, CodeSignal, or In-person Interview) with their deadline.
- As a job applicant, I want to visualize my application statistics (# of application, rejection, interviews) in charts and graphs
- As a job applicant, I want to edit some application listings so that I can fix data that is wrong or has not been extracted.
- As a job applicant, search, filter, sort so that I can quickly find a relevant job.

**Non-essential** (nice-to-have)

- As a job applicant, when I receive an invitation for an interview, I’d like to be notified on my dashboard so I can reply
- As a job applicant, I want to have a way to easily learn more about the company I applied for (company logo, summary, company website, etc.).
- As a job applicant, I can change dashboard style in different formats such as list or column
- As a job applicant, I want recommendations on similar jobs and get informed on new job openings.

## Software Architecture & Technology Stack

- **Frontend**: React, TypeScript, TailwindCSS
- **Backend**: Django - Python, Gmail API, OpenAI API
- **Infra & Deploy**: OnRender, SupaBase
- **Database**: PostgreSQL
- **Testing**: Jest, Cypress, Django Built-in  

## Similar Existing Apps

**Simplify**: Doesn’t get automatically updated, it is not connected to email. Only tracks applications that are submitted via Simplify
**Wonsulting.ai**: Inaccurate updates, it creates multiple boxes and stages for the same job.
(https://www.wonsulting.ai/jobtrackerai) 
**RippleMatch**: Doesn’t get automatically updated, it is not connected to email. Only tracks applications that are submitted via Simplify
