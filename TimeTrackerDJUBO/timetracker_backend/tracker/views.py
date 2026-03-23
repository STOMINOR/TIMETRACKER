from django.shortcuts import render
from rest_framework import viewsets
from .models import User, Attendance
from .serializers import UserSerializer, AttendanceSerializer

# Create your views here.

class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all()
    serializer_class = UserSerializer

class AttendanceViewSet(viewsets.ModelViewSet):
    queryset = Attendance.objects.all()
    serializer_class = AttendanceSerializer
