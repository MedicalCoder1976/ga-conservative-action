with topics (
  level, county, concern_topic, description, geographic_area,
  citation_title, citation_url
) as (
  values
  ('national', null, 'Inflation & Cost of Living', 'Official price measures for the Atlanta metropolitan area.', 'Nationwide', 'Consumer Price Index, Atlanta-Sandy Springs-Roswell', 'https://www.bls.gov/regions/southeast/news-release/consumerpriceindex_atlanta.htm'),
  ('national', null, 'Border Security Programs', 'Georgia border-security grant and support programs.', 'Nationwide', 'State Border Security Reinforcement Fund Grant Program', 'https://gema.georgia.gov/state-border-security-reinforcement-fund-sbsrf-grant-program'),
  ('national', null, 'Crime & Safety', 'Official Georgia crime-statistics resources.', 'Nationwide', 'Crime Statistics', 'https://gbi.georgia.gov/services/crime-statistics'),
  ('national', null, 'Healthcare Costs', 'State-level health expenditure data and reporting.', 'Nationwide', 'State (Residence) | CMS', 'https://www.cms.gov/data-research/statistics-trends-and-reports/national-health-expenditure-data/state-residence'),
  ('national', null, 'Education - School Choice', 'Official information about the Georgia Promise Scholarship.', 'Nationwide', 'Georgia Promise Scholarship', 'https://gsfc.georgia.gov/programs-and-regulations/georgia-promise-scholarship'),
  ('national', null, 'Job Market & Wages', 'Georgia employment, industry, unemployment, and wage resources.', 'Nationwide', 'Get Labor Market Information', 'https://dol.georgia.gov/get-labor-market-information'),
  ('national', null, 'Energy & Gas Prices', 'Official weekly United States gasoline and diesel price reporting.', 'Nationwide', 'Gasoline and Diesel Fuel Update', 'https://www.eia.gov/petroleum/gasdiesel/'),
  ('national', null, 'Agency Rules and Oversight', 'Reference material for Georgia agency rules and regulatory processes.', 'Nationwide', 'Georgia Rules and Regulations', 'https://rules.sos.ga.gov/'),

  ('state', null, 'Education Funding', 'Georgia public-school revenue, expenditure, and QBE funding resources.', 'Georgia', 'Revenues & Expenditures Explained', 'https://goews.georgia.gov/revenues-expenditures-explained'),
  ('state', null, 'Traffic & Transportation', 'Official I-85 corridor planning and traffic study materials.', 'Georgia', '85 Study Final Report', 'https://www.dot.ga.gov/systems/ProjectDocuments/Studies/85Study/FINAL_PUBLIC_REPORT.pdf'),
  ('state', null, 'Property Taxes', 'Official Georgia property-tax assessment and millage resources.', 'Georgia', 'Property Tax Millage Rates', 'https://dor.georgia.gov/local-government-services/digest-compliance/property-tax-millage-rates'),
  ('state', null, 'Healthcare Access', 'Georgia rural-hospital and healthcare-access support programs.', 'Rural Georgia', 'Hospital Services Program', 'https://dch.georgia.gov/divisionsoffices/state-office-rural-health/hospital-services-program'),
  ('state', null, 'Agriculture Support', 'Official statistics and reporting for Georgia agriculture.', 'Georgia', 'USDA/NASS 2025 State Agriculture Overview for Georgia', 'https://sb.nass.usda.gov/Quick_Stats/Ag_Overview/stateOverview.php?state=GEORGIA'),
  ('state', null, 'Election Integrity', 'Official Georgia post-election audit information.', 'Georgia', 'Elections Audit Information', 'https://sos.ga.gov/page/elections-audit-information'),
  ('state', null, 'Youth Employment Programs', 'Georgia employment and transition programs for youth in state services.', 'Georgia', 'Youth Information', 'https://dfcs.georgia.gov/services/georgia-crew-cultivating-rising-experienced-worker/youth-information'),
  ('state', null, 'Broadband Access', 'Official location-level Georgia broadband-availability mapping.', 'Georgia', '2026 Georgia Broadband Availability Map', 'https://broadband.georgia.gov/2026-georgia-broadband-availability-map'),

  ('local', 'Fulton', 'I-85 Infrastructure', 'Official planning resources for I-85 congestion, safety, and improvements.', 'Fulton County / I-85 corridor', '85 Study Final Report', 'https://www.dot.ga.gov/systems/ProjectDocuments/Studies/85Study/FINAL_PUBLIC_REPORT.pdf'),
  ('local', 'Fulton', 'MARTA Expansion', 'Official MARTA expansion-project and service planning information.', 'Fulton County / Atlanta', 'MARTA Expansion', 'https://www.itsmarta.com/expansion.aspx'),
  ('local', 'Fulton', 'School Quality in APS', 'Official Atlanta Public Schools performance and evaluation briefs.', 'Atlanta Public Schools', 'Data and Evaluation Briefs - Atlanta Public Schools', 'https://www.atlantapublicschools.us/about/departments/performance/data-information-group/data-and-evaluation-briefs'),
  ('local', 'Fulton', 'Affordable Housing', 'Official HUD rent estimates that can be used to evaluate housing costs.', 'Fulton County / Atlanta', '50th Percentile Rent Estimates', 'https://www.huduser.gov/portal/datasets/50th-percentile-rents.html'),
  ('local', 'Gwinnett', 'Population Growth Management', 'Official Census population resources relevant to local planning.', 'Gwinnett County', 'U.S. Census Bureau QuickFacts', 'https://www.census.gov/quickfacts/fact/table/gwinnettcountygeorgia/PST045225'),
  ('local', 'Gwinnett', 'School Overcrowding', 'Official district resources for projected enrollment, school capacity, and growth planning.', 'Gwinnett County schools', 'Monitoring Growth and Development - Gwinnett County Public Schools', 'https://www.gcpsk12.org/about-us/capital-plan/monitoring-growth-and-development'),
  ('local', 'Gwinnett', 'Road Congestion', 'Official GDOT corridor-study resources for traffic and congestion planning.', 'Gwinnett County', '85 Study Final Report', 'https://www.dot.ga.gov/systems/ProjectDocuments/Studies/85Study/FINAL_PUBLIC_REPORT.pdf'),
  ('local', 'Cobb', 'Property Taxes & Millage', 'Official Georgia millage-rate and property-tax resources.', 'Cobb County', 'Property Tax Millage Rates', 'https://dor.georgia.gov/local-government-services/digest-compliance/property-tax-millage-rates'),
  ('local', 'Cobb', 'School Curriculum', 'Official Georgia standards and curriculum guidance.', 'Cobb County schools', 'English Language Arts - Georgia Department of Education', 'https://www.gadoe.org/learning/english-language-arts/'),
  ('local', 'DeKalb', 'Public Safety & Police', 'Official state crime-statistics resources.', 'DeKalb County', 'Crime Statistics', 'https://gbi.georgia.gov/services/crime-statistics'),
  ('local', 'DeKalb', 'Homelessness', 'Official federal homelessness point-in-time reporting.', 'DeKalb County / Metro Atlanta', '2025 AHAR: Part 1 - PIT Estimates of Homelessness in the U.S.', 'https://www.huduser.gov/portal/datasets/ahar/2025-ahar-part-1-pit-estimates-of-homelessness-in-the-us.html'),
  ('local', 'Clayton', 'Job Opportunities', 'Official Georgia employment and wage-information resources.', 'Clayton County', 'Get Labor Market Information', 'https://dol.georgia.gov/get-labor-market-information'),
  ('local', 'Clayton', 'School Safety', 'Official Georgia school-safety requirements and reporting resources.', 'Clayton County schools', 'School Safety - Georgia Department of Education', 'https://www.gadoe.org/whole-child-supports/school-safety/'),
  ('local', 'Henry', 'School Expansion Needs', 'Official Henry County Schools construction and capacity expansion resources.', 'Henry County schools', 'Henry County Schools E-SPLOST', 'https://www.henry.k12.ga.us/divisions/business-and-financial-services/financial-information/education-special-purpose-local-option-sales-tax'),
  ('local', 'Henry', 'I-75 Traffic', 'Official GDOT I-75 South corridor planning materials.', 'Henry County / I-75 corridor', 'I-75 South Corridor and Subarea Master Plan Fact Sheet', 'https://www.dot.ga.gov/BuildSmart/Studies/Completed%20Studies/I-75South/FactSheet.pdf'),
  ('local', 'Cobb', 'Marietta Downtown Development', 'Official city planning for Marietta land use, redevelopment, transportation, and services.', 'Marietta', 'City of Marietta Comprehensive Plan', 'https://www.mariettaga.gov/659/Comprehensive-Plan'),
  ('local', 'Camden', 'Broadband Access', 'Official Georgia location-level broadband-availability resources.', 'Camden County', '2026 Georgia Broadband Availability Map', 'https://broadband.georgia.gov/2026-georgia-broadband-availability-map'),
  ('local', 'Echols', 'Agricultural Support', 'Official statistics for Georgia farms, acreage, crops, and livestock.', 'Echols County / statewide reference', 'USDA/NASS 2025 State Agriculture Overview for Georgia', 'https://sb.nass.usda.gov/Quick_Stats/Ag_Overview/stateOverview.php?state=GEORGIA'),
  ('local', 'Charlton', 'Rural Healthcare', 'Official Georgia rural-hospital and healthcare-access programs.', 'Charlton County', 'Hospital Services Program', 'https://dch.georgia.gov/divisionsoffices/state-office-rural-health/hospital-services-program')
)
insert into public.voter_concerns (
  level, county, concern_topic, description, what_they_say, frequency,
  demographic_group, geographic_area, mention_count, mentions_trend,
  source_type, is_trending, impact_score
)
select
  level, county, concern_topic, description, null, 1,
  'Residents', geographic_area, 0, 'stable',
  'admin_entry', false, 1
from topics
where not exists (
  select 1
  from public.voter_concerns existing
  where existing.level = topics.level
    and existing.concern_topic = topics.concern_topic
    and coalesce(existing.county, '') = coalesce(topics.county, '')
);
