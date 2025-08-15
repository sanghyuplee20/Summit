"""
URL configuration for backend project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/5.0/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""

from django.contrib import admin
from django.urls import path
from api.views import (
    save_token_view,
    fetch_emails_view,
    get_calendars_view,
    get_events_view,
    create_event_view,
    update_event_view,
    delete_event_view,
)
from api.notifications import gmail_notification_view
from api.views import chatbot_view
urlpatterns = [
    path("admin/", admin.site.urls),
    path('api/save-token/', save_token_view, name='save_token'),
    path('api/fetch-emails/', fetch_emails_view, name='fetch_emails'),
    path('gmail/notification/', gmail_notification_view, name='gmail_notification'),
    
    # Google Calendar API endpoints
    path('api/calendars/', get_calendars_view, name='get_calendars'),
    path('api/events/', get_events_view, name='get_events'),
    path('api/events/create/', create_event_view, name='create_event'),
    path('api/events/<str:event_id>/', update_event_view, name='update_event'),
    path('api/events/<str:event_id>/delete/', delete_event_view, name='delete_event'),
  
    # Chatbot endpoints
    path('api/chatbot_view/', chatbot_view, name='chatbot_view')

]