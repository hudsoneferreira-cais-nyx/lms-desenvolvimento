-- =====================================================================
-- Bootstrap: primeira empresa + promoção do primeiro usuário a admin
-- Rode DEPOIS de criar sua conta pela tela de login do app.
-- Ajuste o e-mail e o nome da empresa antes de executar.
-- =====================================================================

insert into organizations (name, slug, logo_initials)
values ('Grupo Horizonte', 'grupo-horizonte', 'GH')
on conflict (slug) do nothing;

update profiles p
set organization_id  = (select id from organizations where slug = 'grupo-horizonte'),
    role             = 'admin',
    is_platform_admin = true,     -- consultoria: enxerga todas as empresas
    job_title        = 'Administrador'
where p.email = 'SEU-EMAIL@EXEMPLO.COM';

-- Conferir:
-- select id, email, role, is_platform_admin, organization_id from profiles;
