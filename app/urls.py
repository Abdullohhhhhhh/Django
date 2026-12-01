from django.contrib import admin
from django.urls import path, include
from . import views

urlpatterns = [
    path("", views.index, name="index"),
    path("product/<int:pk>/", views.product, name="product"),
    path("portfolio/", views.portfolio, name="portfolio"),
]
