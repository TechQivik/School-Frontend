export const isSchoolAdminRole = roleOrUser => {
  const role = typeof roleOrUser === 'string'
    ? roleOrUser
    : roleOrUser?.permissionRole || roleOrUser?.role
  return ['SCHOOL_ADMIN', 'PRINCIPAL', 'CORRESPONDENT'].includes(role)
}

export const isSchoolAdminAccount = roleOrUser => {
  const role = typeof roleOrUser === 'string'
    ? roleOrUser
    : roleOrUser?.role
  return role === 'SCHOOL_ADMIN'
}
