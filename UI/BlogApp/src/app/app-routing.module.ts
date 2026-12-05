import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AddCategoryComponent } from './features/category/add-category/add-category.component';
import { EditCategoryComponent } from './features/category/edit-category/edit-category.component';
import { AddBlogpostComponent } from './features/blog-post/add-blogpost/add-blogpost.component';
import { EditBlogpostComponent } from './features/blog-post/edit-blogpost/edit-blogpost.component';
import { LoginComponent } from './features/auth/login/login.component';
import { RegisterComponent } from './features/auth/register/register.component';
import { LandingComponent } from './features/landing/landing.component';
import { AdminDashboardComponent } from './features/admin/admin-dashboard/admin-dashboard.component';
import { CreatorAccessComponent } from './features/admin/creator-access/creator-access.component';
import { PostDashboardListComponent } from './features/blog-post/post-dashboard-list/post-dashboard-list.component';
import { AdminCategoryListComponent } from './features/admin/category-list/admin-category-list.component';
import { AdminGuard } from './features/admin/admin-dashboard/admin.guard';
import { CreatorDashboardComponent } from './features/creator/creator-dashboard/creator-dashboard.component';
import { CreatorGuard } from './features/creator/creator.guard';

const routes: Routes = [
  {
    path: 'admin',
    component: AdminDashboardComponent,
    canActivate: [AdminGuard],
    data: { dashboardRoot: '/admin', isAdminDashboard: true },
    children: [
      {
        path: '',
        redirectTo: 'blogposts',
        pathMatch: 'full'
      },
      {
        path: 'categories/add',
        component: AddCategoryComponent
      },
      {
        path: 'categories/:id',
        component: EditCategoryComponent
      },
      {
        path: 'blogposts/add',
        component: AddBlogpostComponent,
        data: { postListUrl: '/admin/blogposts' }
      },
      {
        path: 'blogposts/:id',
        component: EditBlogpostComponent,
        data: { postListUrl: '/admin/blogposts', canDeletePosts: true }
      },
      {
        path: 'categories',
        component: AdminCategoryListComponent
      },
      {
        path: 'blogposts',
        component: PostDashboardListComponent
      },
      {
        path: 'creator-access',
        component: CreatorAccessComponent
      }
    ]
  },
  {
    path: 'creator',
    component: CreatorDashboardComponent,
    canActivate: [CreatorGuard],
    data: { dashboardRoot: '/creator', isAdminDashboard: false },
    children: [
      {
        path: '',
        redirectTo: 'blogposts',
        pathMatch: 'full'
      },
      {
        path: 'blogposts/add',
        component: AddBlogpostComponent,
        data: { postListUrl: '/creator/blogposts' }
      },
      {
        path: 'blogposts/:id',
        component: EditBlogpostComponent,
        data: { postListUrl: '/creator/blogposts', canDeletePosts: false }
      },
      {
        path: 'blogposts',
        component: PostDashboardListComponent
      }
    ]
  },
  { 
    path: 'login', 
    component: LoginComponent 
  },
  { 
    path: 'register', 
    component: RegisterComponent 
  },
  { 
    path: '', 
    component: LandingComponent 
  },
  { 
    path: '**', 
    redirectTo: '' 
  }
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }
