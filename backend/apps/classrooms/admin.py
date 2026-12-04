from django.contrib import admin
from .models import Subject, SubjectTeachingAssignment, SubjectEnrolment, LiveLesson, LiveMeeting, LessonAttendance, WaitingRoomEntry

@admin.register(Subject)
class SubjectAdmin(admin.ModelAdmin):
    list_display = ("name", "code", "level", "is_active")
    list_filter = ("level", "is_active")
    search_fields = ("name", "code")

@admin.register(SubjectTeachingAssignment)
class AssignmentAdmin(admin.ModelAdmin):
    list_display = ("subject", "lecturer", "assigned_at")
    search_fields = ("subject__name", "lecturer__email")

@admin.register(SubjectEnrolment)
class EnrolmentAdmin(admin.ModelAdmin):
    list_display = ("student", "subject", "status", "enrolled_at")
    list_filter = ("status", "subject")
    search_fields = ("student__email", "subject__name")

@admin.register(LiveLesson)
class LiveLessonAdmin(admin.ModelAdmin):
    list_display = ("title", "subject", "teacher", "starts_at", "duration_minutes", "status")
    list_filter = ("status", "subject")
    search_fields = ("title", "teacher__email")

admin.site.register(LiveMeeting)
admin.site.register(LessonAttendance)

admin.site.register(WaitingRoomEntry)
